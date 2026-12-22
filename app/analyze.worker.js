import {analyze} from './citations.js';
self.onmessage=({data})=>{
  try{self.postMessage(analyze(data))}
  catch(e){self.postMessage({error:String(e)})}
};
