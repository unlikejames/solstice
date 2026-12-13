# Builds public/og/<type>.png (1200x630): the link preview for a shared year, one per type, drawn with the app's own icon and title renderers.
import asyncio,base64,io,sys
from playwright.async_api import async_playwright
from PIL import Image
T=[('polyglot','The Polyglot','globe','New languages, in bursts.'),('scholar','The Scholar','scroll','A year of reading other people’s code.'),
   ('wizard','The Wizard','hat','Big bursts, across many projects.'),('rocketeer','The Rocketeer','rocket','Big bursts, on one main project.'),
   ('craftsperson','The Craftsperson','hammer','Steady work, on one main project.'),('explorer','The Explorer','compass','Steady work, across many projects.'),
   ('seedling','The Seedling','sprout','A quiet start, with room to grow.')]
JS="""async ([name,icon,line])=>{
  const W=1200,H=630,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  await Promise.all(['600 46px Geist','500 34px Geist','500 26px "Geist Mono"'].map(f=>document.fonts.load(f).catch(()=>{})));
  g.fillStyle='#121212';g.fillRect(0,0,W,H);
  SolsticeIcons.frame(icon,4);const ic=SolsticeIcons.canvas,iw=600,ih=iw*ic.height/ic.width;g.drawImage(ic,W-iw+20,(H-ih)/2-20,iw,ih);
  g.fillStyle='#f5f5f5';g.font='600 40px Geist,sans-serif';g.textBaseline='alphabetic';g.fillText('Solstice',90,110);
  g.fillStyle='#8a8a8a';g.font='500 26px "Geist Mono",monospace';g.fillText('THEIR 2026 ON GITHUB',90,205);
  const tc=document.createElement('canvas');const tt=tiltTitle(tc,name+'.');tt.still(4,1);
  const tw=700,th=tw*tc.height/tc.width;g.drawImage(tc,90-tw*.072,262-th*.3,tw,th);tt.stop();
  g.fillStyle='#bdbdbd';g.font='500 34px Geist,sans-serif';g.fillText(line,90,470);
  g.fillStyle='#6a6a6a';g.font='500 26px "Geist Mono",monospace';g.fillText('yoursolstice.netlify.app',90,560);
  return cv.toDataURL('image/png')}"""
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=await br.new_page(viewport={'width':390,'height':844})
    await pg.goto('file:///home/claude/solstice/dist/index.html');await pg.wait_for_timeout(2500)
    only=sys.argv[1:] 
    for key,name,icon,line in T:
      if only and key not in only: continue
      d=await pg.evaluate(JS,[name,icon,line])
      Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB').save(f'/home/claude/solstice/public/og/{key}.jpg',quality=88,progressive=True)
      print(key)
    await br.close()
asyncio.run(main())
