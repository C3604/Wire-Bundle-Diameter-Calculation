import i18n from "../i18n/index.js";

const TYPE_MESSAGE_KEYS = {
  Thin: "wire_type_thin",
  Thick: "wire_type_thick",
  "Ultra Thin": "wire_type_ultra_thin",
  thin: "wire_type_thin",
  thick: "wire_type_thick",
  ultraThin: "wire_type_ultra_thin",
};

export function getWireTypeLabel(type) {
  if (!type) return "";
  const messageKey = TYPE_MESSAGE_KEYS[type];
  if (Object.hasOwn(TYPE_MESSAGE_KEYS, type)) {
    const localized = i18n.getMessage(messageKey);
    if (localized) return localized;
  }
  return type;
}
