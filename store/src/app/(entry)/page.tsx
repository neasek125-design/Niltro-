// "/" only chooses a language: last choice, then the browser's, then Hebrew.
const js = `(function(){var l;try{l=localStorage.getItem("neither-lang")}catch(e){}if(l!=="he"&&l!=="en"){var n=(navigator.languages||[navigator.language||""]);l="he";for(var i=0;i<n.length;i++){if(/^(he|iw)/i.test(n[i])){l="he";break}if(/^en/i.test(n[i])){l="en";break}}}location.replace("/"+l+"/"+location.search+location.hash)})()`;
export default function Page() {
  return (<><script dangerouslySetInnerHTML={{ __html: js }} /><noscript><p style={{ font: "24px sans-serif", padding: 24 }}><a href="/he/">עברית</a> <a href="/en/">English</a></p></noscript></>);
}
