export const BCRYPT_MAX_PASSWORD_BYTES = 72;
export const BCRYPT_PASSWORD_LIMIT_MESSAGE = "Password must not exceed 72 UTF-8 bytes";

export function isBcryptPasswordWithinByteLimit(password) {
  return (
    typeof password === "string" &&
    Buffer.byteLength(password, "utf8") <= BCRYPT_MAX_PASSWORD_BYTES
  );
}
