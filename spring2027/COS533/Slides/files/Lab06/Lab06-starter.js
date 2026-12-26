// COS533 Lab 06 | One voucher, one lunch
// Check the received bytes against the original tag. Accept only valid scans with an unused ID. Record an ID only after acceptance. Each case starts with an empty history.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: tagValid, first, second.

async function solve({id,item,received,history}) {
  const api=crypto.subtle;
  const key=await api.generateKey({name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
  const bytes=meal=>new TextEncoder().encode(JSON.stringify([id,meal]));
  const tag=await api.sign("HMAC",key,bytes(item));
  const tagValid=await api.verify("HMAC",key,tag,todo("Encode the scanned meal using bytes(...)."));
  const used=new Set();
  function scan() {
    if (todo("Reject an invalid tag or an ID already in used.")) return false;
    used.add(id);
    return true;
  }
  const first=scan();
  if (history!=="Keep") used.clear();
  return {tagValid,first,second:scan()};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
