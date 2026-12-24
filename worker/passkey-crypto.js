/**
 * 零依赖 WebAuthn Passkey（通行密钥）核心密码学工具
 *
 * 运行于 Cloudflare Workers Web Crypto（crypto.subtle）：
 * - 支持 ES256 (COSE alg -7, ECDSA P-256 + SHA-256) —— 1Password / Apple 密码 / Windows Hello 主流算法
 * - 支持 RS256 (COSE alg -257, RSASSA-PKCS1-v1_5 + SHA-256) —— 兼容部分传统硬件密钥
 * - 极简 CBOR 解码器解析 attestationObject 与 COSE 公钥
 * - ASN.1 DER -> IEEE P1363 64 字节 ECDSA 签名转换
 */

export function bytesToBase64Url(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlToBytes(b64url) {
  const normalized = String(b64url || "")
    .trim()
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLen);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function randomBase64Url(byteLength = 32) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return bytesToBase64Url(buf);
}

export async function sha256Bytes(data) {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}

export function bytesEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function decodeCborFirst(bytes, startOffset = 0) {
  let offset = startOffset;

  function readUint(additional) {
    if (additional < 24) return additional;
    if (additional === 24) {
      if (offset + 1 > bytes.length) throw new Error("CBOR 截断");
      return bytes[offset++];
    }
    if (additional === 25) {
      if (offset + 2 > bytes.length) throw new Error("CBOR 截断");
      const v = (bytes[offset] << 8) | bytes[offset + 1];
      offset += 2;
      return v;
    }
    if (additional === 26) {
      if (offset + 4 > bytes.length) throw new Error("CBOR 截断");
      const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 4);
      offset += 4;
      return view.getUint32(0, false);
    }
    if (additional === 27) {
      if (offset + 8 > bytes.length) throw new Error("CBOR 截断");
      const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8);
      offset += 8;
      const hi = view.getUint32(0, false);
      const lo = view.getUint32(4, false);
      return hi * 4294967296 + lo;
    }
    throw new Error(`不支持的 CBOR 长度编码: ${additional}`);
  }

  function decodeItem() {
    if (offset >= bytes.length) throw new Error("CBOR 意外结束");
    const initial = bytes[offset++];
    const major = initial >> 5;
    const additional = initial & 0x1f;

    if (major === 0) return readUint(additional);
    if (major === 1) return -1 - readUint(additional);
    if (major === 2) {
      const len = readUint(additional);
      if (offset + len > bytes.length) throw new Error("CBOR 字节串截断");
      const slice = bytes.slice(offset, offset + len);
      offset += len;
      return slice;
    }
    if (major === 3) {
      const len = readUint(additional);
      if (offset + len > bytes.length) throw new Error("CBOR 文本串截断");
      const text = new TextDecoder().decode(bytes.subarray(offset, offset + len));
      offset += len;
      return text;
    }
    if (major === 4) {
      const len = readUint(additional);
      const arr = [];
      for (let i = 0; i < len; i++) arr.push(decodeItem());
      return arr;
    }
    if (major === 5) {
      const len = readUint(additional);
      const map = new Map();
      for (let i = 0; i < len; i++) {
        const k = decodeItem();
        const v = decodeItem();
        map.set(k, v);
      }
      return map;
    }
    if (major === 6) {
      readUint(additional);
      return decodeItem();
    }
    if (major === 7) {
      if (additional === 20) return false;
      if (additional === 21) return true;
      if (additional === 22) return null;
      if (additional === 23) return undefined;
      if (additional === 25) { offset += 2; return 0; }
      if (additional === 26) { offset += 4; return 0; }
      if (additional === 27) { offset += 8; return 0; }
      return null;
    }
    throw new Error(`未知 CBOR 类型: ${major}`);
  }

  const value = decodeItem();
  return { value, offset };
}

export const KNOWN_PASSKEY_PROVIDERS = {
  "bada5566-a7aa-401f-bd96-45619a55120d": "1Password",
  "fbfc3007-154e-4ecc-8c0b-6e020557d7bd": "Apple 密码",
  "dd4ec289-e01d-41c9-bb89-70fa845d4bf2": "Apple 密码",
  "ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4": "Google 密码管理器",
  "d548826e-79b4-db40-a3d8-11116f7e8349": "Bitwarden",
  "08987058-cadc-4b81-b6e1-30de50dcbe96": "Windows Hello",
  "9ddd1817-af5a-4672-a2b9-3e3dd95000a9": "Windows Hello",
  "6028b017-b1d4-4c02-b4b3-afcdafc96bb2": "Windows Hello",
  "531126d6-e717-415c-9320-3d9aa6981239": "Dashlane",
  "f3809540-7f14-49c1-a8b3-8f813b225541": "Enpass",
  "2fc0579f-8113-47ea-b116-bb5a8db9202a": "KeePassXC",
  "b5397666-4885-aa6b-cebf-e52262a439a2": "Proton Pass"
};

export function formatAaguid(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 16) return "";
  let allZero = true;
  let hex = "";
  for (let i = 0; i < 16; i++) {
    if (bytes[i] !== 0) allZero = false;
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  if (allZero) return "";
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function resolvePasskeyProvider(aaguid) {
  if (!aaguid || typeof aaguid !== "string") return "";
  return KNOWN_PASSKEY_PROVIDERS[aaguid.toLowerCase()] || "";
}

export function parseAuthenticatorData(authData) {
  if (!(authData instanceof Uint8Array) || authData.length < 37) {
    throw new Error("authenticatorData 长度无效");
  }
  const rpIdHash = authData.slice(0, 32);
  const flags = authData[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  const attestedCredentialDataIncluded = (flags & 0x40) !== 0;
  const view = new DataView(authData.buffer, authData.byteOffset, authData.byteLength);
  const signCount = view.getUint32(33, false);

  const result = {
    rpIdHash,
    flags,
    userPresent,
    userVerified,
    attestedCredentialDataIncluded,
    signCount
  };

  if (attestedCredentialDataIncluded) {
    if (authData.length < 55) {
      throw new Error("attestedCredentialData 长度不足");
    }
    result.aaguid = formatAaguid(authData.slice(37, 53));
    const credIdLen = view.getUint16(53, false);
    const credIdStart = 55;
    const credIdEnd = credIdStart + credIdLen;
    if (authData.length < credIdEnd) {
      throw new Error("credentialId 越界");
    }
    result.credentialId = authData.slice(credIdStart, credIdEnd);
    const coseDecoded = decodeCborFirst(authData, credIdEnd);
    if (!(coseDecoded.value instanceof Map)) {
      throw new Error("COSE 公钥格式无效");
    }
    result.cosePublicKey = coseDecoded.value;
  }

  return result;
}

export function coseKeyToJwk(coseMap) {
  const kty = coseMap.get(1);
  const alg = coseMap.get(3);

  if (kty === 2 && alg === -7) {
    const crv = coseMap.get(-1);
    const x = coseMap.get(-2);
    const y = coseMap.get(-3);
    if (crv !== 1 || !(x instanceof Uint8Array) || !(y instanceof Uint8Array)) {
      throw new Error("仅支持 P-256 (ES256) 椭圆曲线密钥");
    }
    return {
      alg: -7,
      jwk: {
        kty: "EC",
        crv: "P-256",
        x: bytesToBase64Url(x),
        y: bytesToBase64Url(y),
        ext: true
      }
    };
  }

  if (kty === 3 && alg === -257) {
    const n = coseMap.get(-1);
    const e = coseMap.get(-2);
    if (!(n instanceof Uint8Array) || !(e instanceof Uint8Array)) {
      throw new Error("RSA 公钥参数不完整");
    }
    return {
      alg: -257,
      jwk: {
        kty: "RSA",
        n: bytesToBase64Url(n),
        e: bytesToBase64Url(e),
        ext: true
      }
    };
  }

  throw new Error(`不支持的通行密钥算法 (kty=${kty}, alg=${alg})`);
}

export async function importPasskeyPublicKey(jwk, alg) {
  if (alg === -7) {
    return crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
  }
  if (alg === -257) {
    return crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
  }
  throw new Error(`不支持的签名算法: ${alg}`);
}

export function derToP1363(sigBytes) {
  if (sigBytes.length === 64 && sigBytes[0] !== 0x30) {
    return sigBytes;
  }
  if (sigBytes.length < 8 || sigBytes[0] !== 0x30) {
    throw new Error("ECDSA DER 签名头无效");
  }
  let offset = 2;
  if ((sigBytes[1] & 0x80) !== 0) {
    const lenBytes = sigBytes[1] & 0x7f;
    offset = 2 + lenBytes;
  }
  if (sigBytes[offset++] !== 0x02) throw new Error("ECDSA DER 缺少 r 整数标记");
  const rLen = sigBytes[offset++];
  const rSlice = sigBytes.slice(offset, offset + rLen);
  offset += rLen;

  if (sigBytes[offset++] !== 0x02) throw new Error("ECDSA DER 缺少 s 整数标记");
  const sLen = sigBytes[offset++];
  const sSlice = sigBytes.slice(offset, offset + sLen);

  function to32(bytes) {
    let start = 0;
    while (start < bytes.length - 1 && bytes[start] === 0x00) start++;
    const trimmed = bytes.slice(start);
    if (trimmed.length > 32) throw new Error("ECDSA 分量超过 32 字节");
    const out = new Uint8Array(32);
    out.set(trimmed, 32 - trimmed.length);
    return out;
  }

  const out = new Uint8Array(64);
  out.set(to32(rSlice), 0);
  out.set(to32(sSlice), 32);
  return out;
}

export async function verifyRegistrationResponse(params) {
  const clientDataBytes = base64UrlToBytes(params.clientDataJSON);
  let clientData;
  try {
    clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
  } catch {
    throw new Error("clientDataJSON 解析失败");
  }

  if (clientData.type !== "webauthn.create") {
    throw new Error("clientData.type 不是 webauthn.create");
  }
  if (clientData.challenge !== params.expectedChallenge) {
    throw new Error("注册 challenge 不匹配");
  }
  if (clientData.origin !== params.expectedOrigin) {
    throw new Error(`注册来源域名不匹配（期望 ${params.expectedOrigin}）`);
  }

  const attBytes = base64UrlToBytes(params.attestationObject);
  const attDecoded = decodeCborFirst(attBytes, 0).value;
  if (!(attDecoded instanceof Map)) {
    throw new Error("attestationObject 不是有效的 CBOR Map");
  }
  const authDataBytes = attDecoded.get("authData");
  if (!(authDataBytes instanceof Uint8Array)) {
    throw new Error("attestationObject 缺少 authData");
  }

  const parsedAuth = parseAuthenticatorData(authDataBytes);
  const expectedRpIdHash = await sha256Bytes(new TextEncoder().encode(params.expectedRpId));
  if (!bytesEqual(parsedAuth.rpIdHash, expectedRpIdHash)) {
    throw new Error("rpIdHash 校验失败");
  }
  if (!parsedAuth.userPresent) {
    throw new Error("未检测到用户现场确认（UP 标志位未置位）");
  }
  if (!parsedAuth.attestedCredentialDataIncluded || !parsedAuth.credentialId || !parsedAuth.cosePublicKey) {
    throw new Error("缺少公钥凭证数据");
  }

  const { alg, jwk } = coseKeyToJwk(parsedAuth.cosePublicKey);
  await importPasskeyPublicKey(jwk, alg);

  const aaguid = parsedAuth.aaguid || "";
  return {
    credentialId: bytesToBase64Url(parsedAuth.credentialId),
    alg,
    publicKeyJwk: jwk,
    signCount: parsedAuth.signCount,
    aaguid,
    provider: resolvePasskeyProvider(aaguid)
  };
}

export async function verifyAuthenticationResponse(params) {
  const clientDataBytes = base64UrlToBytes(params.clientDataJSON);
  let clientData;
  try {
    clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
  } catch {
    throw new Error("clientDataJSON 解析失败");
  }

  if (clientData.type !== "webauthn.get") {
    throw new Error("clientData.type 不是 webauthn.get");
  }
  if (clientData.challenge !== params.expectedChallenge) {
    throw new Error("登录 challenge 不匹配");
  }
  if (clientData.origin !== params.expectedOrigin) {
    throw new Error(`登录来源域名不匹配（期望 ${params.expectedOrigin}）`);
  }

  const authDataBytes = base64UrlToBytes(params.authenticatorData);
  const parsedAuth = parseAuthenticatorData(authDataBytes);
  const expectedRpIdHash = await sha256Bytes(new TextEncoder().encode(params.expectedRpId));
  if (!bytesEqual(parsedAuth.rpIdHash, expectedRpIdHash)) {
    throw new Error("rpIdHash 校验失败");
  }
  if (!parsedAuth.userPresent) {
    throw new Error("未检测到用户确认（UP 标志位未置位）");
  }

  const prevCount = Number(params.storedCredential.signCount) || 0;
  if (prevCount > 0 && parsedAuth.signCount > 0 && parsedAuth.signCount <= prevCount) {
    throw new Error("通行密钥签名计数器异常，已拒绝登录");
  }

  const clientDataHash = await sha256Bytes(clientDataBytes);
  const signedData = new Uint8Array(authDataBytes.length + clientDataHash.length);
  signedData.set(authDataBytes, 0);
  signedData.set(clientDataHash, authDataBytes.length);

  const rawSig = base64UrlToBytes(params.signature);
  const key = await importPasskeyPublicKey(params.storedCredential.publicKeyJwk, params.storedCredential.alg);

  let ok = false;
  if (params.storedCredential.alg === -7) {
    const p1363Sig = derToP1363(rawSig);
    ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      p1363Sig,
      signedData
    );
  } else if (params.storedCredential.alg === -257) {
    ok = await crypto.subtle.verify(
      { name: "RSASSA-PKCS1-v1_5" },
      key,
      rawSig,
      signedData
    );
  } else {
    throw new Error(`不支持的验证算法: ${params.storedCredential.alg}`);
  }

  if (!ok) {
    throw new Error("通行密钥签名验证失败");
  }

  return {
    verified: true,
    newSignCount: parsedAuth.signCount
  };
}
