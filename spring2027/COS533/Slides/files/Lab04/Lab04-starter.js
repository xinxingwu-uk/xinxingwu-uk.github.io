// COS533 Lab 04 | Pair two devices
// Supply the other device’s public key and compare the derived bytes. The browser creates fresh keys on each run. Return only the comparison and bit count.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: match, bits.

async function solve({mode}) {
  const api = crypto.subtle;
  const make = () => api.generateKey({name:"ECDH",namedCurve:"P-256"},false,["deriveBits"]);
  let [a,b,c] = await Promise.all([make(),make(),make()]);
  if (mode==="Swap roles") [a,b]=[b,a];
  const derive = async (mine,peer) => new Uint8Array(await api.deriveBits(
    {name:"ECDH",public:peer},mine.privateKey,256));
  const left = await derive(a, todo("Use device b’s public key."));
  const right = await derive(b, mode==="Different peer" ? c.publicKey : a.publicKey);
  const match = left.every((byte,i) => todo("Check each byte against the byte in right at index i."));
  return {match, bits:left.length*8};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
