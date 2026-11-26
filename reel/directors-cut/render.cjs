const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const folder=__dirname;
const fps=30, duration=15;
const local=file=>pathToFileURL(path.resolve(folder,file)).href;

// Capture two real states from the deployed site's storefront component at retina resolution.
async function productImages(browser){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,reducedMotion:'reduce'});
  try{
    await page.goto(local('../../dist/index.html')+'#story-bakery');
    await page.locator('[data-gallery-picker]').selectOption('bakery');
    const panel=page.locator('.gp-bakery');
    const images=[];
    for(const size of ['6–8','10–12']){
      await panel.getByRole('button',{name:size,exact:true}).click();
      await panel.locator('img').evaluate(img=>img.decode());
      images.push('data:image/png;base64,'+(await panel.screenshot()).toString('base64'));
    }
    return images;
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files']});
  let encoder;
  try{
    const states=await productImages(browser);
    const page=await browser.newPage();await page.goto(local('composition.html'));
    await page.evaluate(async images=>await window.prepare(images),states);
    const target=process.argv[2]||path.join(folder,'silent.mp4');
    encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-an','-vf','scale=out_color_matrix=bt709','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-movflags','+faststart',target],{stdio:['pipe','inherit','inherit']});
    const done=once(encoder,'close');
    for(let i=0;i<fps*duration;i++){
      const jpeg=await page.evaluate(t=>{draw(t);return document.querySelector('canvas').toDataURL('image/jpeg',.95).split(',')[1]},i/fps);
      if(!encoder.stdin.write(Buffer.from(jpeg,'base64')))await once(encoder.stdin,'drain');
    }
    encoder.stdin.end();const [status]=await done;if(status)throw Error('Encoder exit '+status);
  }finally{if(encoder?.exitCode===null)encoder.kill();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
