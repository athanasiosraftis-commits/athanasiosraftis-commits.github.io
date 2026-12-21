// Μικρός πελάτης MQTT 5 πάνω από WebSocket. Τα δωμάτια περνούν από δωρεάν δημόσιους διακομιστές,
// οπότε δεν χρειάζεται δικός μας server. Στέλνουμε σε όλους μαζί: αν πέσει ένας, δουλεύουν οι άλλοι.
// Ό,τι στέλνεται είναι δημόσιο και σβήνεται μόνο του μετά από 3 ώρες.
const BROKERS=globalThis.KOUIZ_BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const EXPIRY=3*3600;
class Net{
  constructor(onmsg,onstate){this.on=onmsg;this.st=onstate;this.kept=new Map();this.sub=null;this.links=[]}
  get up(){return this.links.some(l=>l.ok)}
  open(topic){this.close();this.sub=topic;this.links=BROKERS.map(url=>({url,ok:false,wait:1000}));this.links.forEach(l=>this.dial(l))}
  close(){for(const l of this.links){l.dead=true;clearInterval(l.ping);clearTimeout(l.redial);try{l.ws.close()}catch{}}this.links=[];this.kept.clear();this.sub=null}
  wake(){for(const l of this.links)if(!l.ws||l.ws.readyState>1){clearTimeout(l.redial);this.dial(l)}}
  // Κρατάει την τελευταία τιμή κάθε θέματος, ώστε να τη βρίσκει και όποιος μπει αργότερα. null = σβήσιμο.
  put(topic,obj){this.kept.set(topic,obj);for(const l of this.links)if(l.ok)this.send(l,topic,obj)}
  send(l,topic,obj){
    const body=obj?Net.enc.encode(JSON.stringify(obj)):[];
    l.ws.send(Net.pkt(0x31,[...Net.str(topic),5,2,...[24,16,8,0].map(b=>EXPIRY>>>b&255),...body]));
  }
  dial(l){
    let ws;try{ws=new WebSocket(l.url,'mqtt')}catch{return}
    l.ws=ws;ws.binaryType='arraybuffer';let buf=new Uint8Array(0);
    const late=setTimeout(()=>{if(!l.ok)ws.close()},9000);
    ws.onopen=()=>ws.send(Net.pkt(0x10,[...Net.str('MQTT'),5,2,0,60,0,...Net.str('kz'+Math.random().toString(36).slice(2,14))]));
    ws.onmessage=e=>{
      const n=new Uint8Array(e.data),b=new Uint8Array(buf.length+n.length);b.set(buf);b.set(n,buf.length);buf=b;
      for(;;){
        if(buf.length<2)return;
        const[len,at]=Net.varint(buf,1);if(at<0||buf.length<at+len)return;
        const p=buf.slice(at,at+len),h=buf[0];buf=buf.slice(at+len);
        if(h>>4===2){
          if(p[1])return ws.close();
          l.ok=true;l.wait=1000;ws.send(Net.pkt(0x82,[0,1,0,...Net.str(this.sub),0]));
          for(const[t,o]of this.kept)if(o)this.send(l,t,o);
          l.ping=setInterval(()=>{try{ws.send(new Uint8Array([0xC0,0]))}catch{}},25000);this.st();
        }else if(h>>4===3)this.got(h,p);
        else if(h>>4===14)ws.close();
      }
    };
    ws.onclose=()=>{clearTimeout(late);clearInterval(l.ping);if(l.ws!==ws||l.dead)return;l.ok=false;this.st();l.redial=setTimeout(()=>this.dial(l),l.wait);l.wait=Math.min(l.wait*2,15000)};
  }
  got(h,p){
    try{
      const tl=p[0]<<8|p[1],topic=Net.dec.decode(p.slice(2,2+tl));let at=2+tl+(h&6?2:0);
      const[pl,a2]=Net.varint(p,at);at=a2+pl;
      this.on(topic,at>=p.length?null:JSON.parse(Net.dec.decode(p.slice(at))),!!(h&1));
    }catch{}
  }
  static enc=new TextEncoder();static dec=new TextDecoder();
  static str(s){const b=Net.enc.encode(s);return[b.length>>8,b.length&255,...b]}
  static pkt(head,body){let n=body.length;const l=[];do{let d=n&127;n>>=7;l.push(n?d|128:d)}while(n);return new Uint8Array([head,...l,...body])}
  static varint(b,i){let v=0,m=1;for(let k=0;k<4;k++){if(i>=b.length)return[0,-1];const d=b[i++];v+=(d&127)*m;if(d<128)return[v,i];m*=128}return[0,-1]}
}
