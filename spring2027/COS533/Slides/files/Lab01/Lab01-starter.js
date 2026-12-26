// COS533 Lab 01 | Campus clue hunt
// Replace the single todo with an expression that adds delta to index. The starter handles wraparound, spaces, numbers and punctuation. Try both directions.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: message.

function solve(input) {
  const delta = input.mode === "Encode" ? input.shift : -input.shift;
  const message = input.text.toUpperCase().replace(/[A-Z]/g, letter => {
    const index = letter.charCodeAt(0) - 65;  // A is 0 and Z is 25
    const shifted = todo("Add the signed shift (delta) to the letter position (index).");
    return String.fromCharCode(65 + (shifted + 26) % 26);
  });
  return {message};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
