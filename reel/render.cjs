// Render the deterministic canvas timeline at full resolution, timed to the recorded VO.
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {once}=require('node:events');
const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const fps=30;
(async()=>{
  const timing=JSON.parse(await fs.readFile(process.argv[2]||path.join(__dirname,'audio/timing.json'),'utf8'));
  const destination=process.argv[3]||path.join(__dirname,'visual.mp4');
  const browser=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']});
  let encoder;
  try{
    const page=await browser.newPage();await page.goto(pathToFileURL(path.join(__dirname,'composition.html')).href);
    await page.evaluate(async data=>{await ready;window.timing=data},timing);
    encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-an','-vf','scale=out_color_matrix=bt709','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-movflags','+faststart',destination],{stdio:['pipe','inherit','inherit']});
    const done=once(encoder,'close');
    for(let i=0;i<Math.ceil(timing.duration*fps);i++){
      const jpeg=await page.evaluate(t=>{draw(t,window.timing);return document.querySelector('canvas').toDataURL('image/jpeg',.94).split(',')[1]},i/fps);
      if(!encoder.stdin.write(Buffer.from(jpeg,'base64')))await once(encoder.stdin,'drain');
    }
    encoder.stdin.end();const [code]=await done;if(code) throw Error('ffmpeg exit '+code);
  }finally{if(encoder?.exitCode===null)encoder.kill();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
