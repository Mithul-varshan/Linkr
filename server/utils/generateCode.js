const crypto = require("crypto");

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DEFAULT_LENGTH = 7;

/**
 * Generate a fixed-length, cryptographically random Base62 short code.
 */
const generateCode = (length = DEFAULT_LENGTH) => {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  }
  return code;
};

module.exports = generateCode;
