export function getId(value) {
  return typeof value === "string" ? value : value?._id ? String(value._id) : "";
}
