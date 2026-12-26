// COS533 Lab 05 | Sign a room change
// Pass the original bytes to sign and the received bytes to verify. The browser supplies a temporary key pair. Keep the signature fixed for both checks.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: originalOK, receivedOK.

async function solve({original,received}) {
  const api=crypto.subtle, encode=text=>new TextEncoder().encode(text);
  const keys=await api.generateKey({name:"RSA-PSS",modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},false,["sign","verify"]);
  const options={name:"RSA-PSS",saltLength:32};
  const signedBytes=encode(original), receivedBytes=encode(received);
  const signature=await api.sign(options,keys.privateKey,todo("Choose the bytes of the original notice."));
  const check=bytes=>api.verify(options,keys.publicKey,signature,bytes);
  return {originalOK:await check(signedBytes),
    receivedOK:await check(todo("Choose the bytes of the notice that arrived."))};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
