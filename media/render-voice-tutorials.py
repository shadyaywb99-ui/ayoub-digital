from pathlib import Path
import math, os, shutil, subprocess, json, wave
from PIL import Image,ImageDraw,ImageFont,ImageOps
from playwright.sync_api import sync_playwright
ROOT=Path.cwd()
OUT=ROOT/'media'; OUT.mkdir(exist_ok=True)
TMP=Path('/tmp/ayoub-voice'); TMP.mkdir(exist_ok=True)
W,H=720,1280
LIME='#dcfa8b'; WHITE='#f5fbf4'; MUTE='#bad0c4'; INK='#102c29'
AR='/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf'
REG='/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf'
EN='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def run(cmd): subprocess.run(cmd,check=True)
def txt(d,s,xy,sz=40,fill=WHITE,rtl=True,bold=True,anchor='mm'):
    f=ImageFont.truetype(AR if rtl and bold else REG if rtl else EN,sz)
    d.text(xy,s,font=f,fill=fill,anchor=anchor,direction='rtl' if rtl else 'ltr',language='ar' if rtl else 'en')
def rr(d,box,r,fill,outline=None,width=1):d.rounded_rectangle(box,r,fill=fill,outline=outline,width=width)
def snap(page,selector,name):
    locator=page.locator(selector)
    locator.screenshot(path=str(TMP/(name+'.png')),animations='disabled')
def fill(page,selector,values):
    for k,v in values.items(): page.locator(selector+' [name="'+k+'"]').first.fill(str(v))
server=subprocess.Popen(['python','-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    with sync_playwright() as pw:
        exe=shutil.which('google-chrome') or shutil.which('chromium')
        browser=pw.chromium.launch(headless=True,executable_path=exe,args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':430,'height':920},device_scale_factor=1.5)
        page.goto('http://127.0.0.1:8765/tools.html',wait_until='networkidle')
        fill(page,'#cv-form',{'name':'نور أحمد','title':'مصمم مواقع','contact':'مثال توضيحي','summary':'أهتم بتطوير واجهات سهلة الاستخدام.','experience':'مشروع تدريبي لتصميم موقع','education':'طالب هندسة معلوماتية','skills':'HTML • CSS'})
        snap(page,'#cv-form','cv-form');page.locator('#cv-form button[type=submit]').click();page.locator('#cv-preview h3').first.wait_for();snap(page,'#cv-preview','cv-result')
        fill(page,'#invoice-form',{'seller':'متجر تجريبي','buyer':'عميل تجريبي','item':'تصميم صفحة','qty':2,'price':25,'discount':5,'tax':0})
        snap(page,'#invoice-form','invoice-form');page.locator('#invoice-form button[type=submit]').click();page.locator('#invoice-preview table').wait_for();assert '45.00' in page.locator('#invoice-preview').inner_text();snap(page,'#invoice-preview','invoice-result')
        fill(page,'#ad-form',{'product':'تصميم مواقع','audience':'أصحاب المشاريع','benefit':'عرض الخدمات بسهولة من الموبايل','cta':'راسلنا للتفاصيل.'})
        snap(page,'#ad-form','ad-form');page.locator('#ad-form button[type=submit]').click();assert 'تصميم مواقع' in page.locator('#ad-preview').inner_text();snap(page,'#ad-preview','ad-result')
        browser.close()
finally: server.terminate()
videos=[
('cv','AYOUB / CV',[
('بدك تعمل سيرة ذاتية؟','مجاناً وبدون تسجيل','هل تحتاج إلى سيرة ذاتية؟ مع أيوب ديجيتال يمكنك إنشاؤها مجاناً، من هاتفك، وبدون تسجيل.',None),
('١ · عبّي معلوماتك','الاسم والخبرات والمهارات','افتح أداة السيرة الذاتية، واكتب اسمك، وخبراتك، وتعليمك، ومهاراتك.','cv-form'),
('٢ · عاين النتيجة','واحفظها بصيغة PDF','اضغط على إنشاء المعاينة، ثم اختر طباعة أو حفظ ملف بي دي إف.','cv-result'),
('جرّبها مجاناً','الرابط في وصف الفيديو','جرّب الأداة الآن. الرابط في وصف الفيديو، وتابع أيوب ديجيتال للمزيد.',None)]),
('invoice','AYOUB / INVOICE',[
('عندك محل أو مشروع؟','أنشئ فاتورة بسيطة','هل لديك محل أو مشروع؟ أنشئ فاتورة بسيطة مجاناً باستخدام أدوات أيوب ديجيتال.',None),
('١ · أضف البنود والأسعار','الكمية · العملة · الخصم','اكتب اسم النشاط والعميل، وأضف البنود والكميات والأسعار، ثم اختر العملة والخصم والضريبة.','invoice-form'),
('٢ · احسب الفاتورة','واطبعها أو احفظها','اضغط على احسب الفاتورة، لتظهر التفاصيل والإجمالي، ثم اطبعها أو احفظها بصيغة بي دي إف.','invoice-result'),
('أداة مجانية على المتصفح','الرابط في وصف الفيديو','هذه أداة للحساب والطباعة وليست نظام دفع. جرّبها من الرابط، وتابع أيوب ديجيتال.',None)]),
('ad','AYOUB / ADS',[
('محتار شو تكتب بإعلانك؟','جهّز مسودة في دقائق','هل تحتار في كتابة إعلان لمشروعك؟ جرّب أداة كتابة الإعلانات المجانية من أيوب ديجيتال.',None),
('١ · وصف المنتج والجمهور','اكتب الفائدة الحقيقية','اكتب اسم المنتج، وحدد الجمهور والفائدة، واختر أسلوب الكتابة المناسب لك.','ad-form'),
('٢ · انسخ مسودة إعلانك','أو انسخ أمراً للذكاء الاصطناعي','أنشئ مسودة مبنية على قالب، وانسخها وعدّلها، أو انسخ أمراً لاستخدامه في مساعد الذكاء الاصطناعي.','ad-result'),
('جرّبها بدون تسجيل','الرابط في وصف الفيديو','الأداة مجانية ولا تتصل بنموذج ذكاء اصطناعي. جرّبها من الرابط، وتابع أيوب ديجيتال.',None)])]
def frame(tag,title,subtitle,screenshot,idx):
    im=Image.new('RGB',(W,H),'#102e29');d=ImageDraw.Draw(im)
    for x in range(0,W,48):d.line((x,0,x,H),fill='#1b3b34')
    for y in range(0,H,48):d.line((0,y,W,y),fill='#1b3b34')
    rr(d,(42,55,678,125),28,'#1f4439')
    txt(d,'AYOUB DIGITAL',(66,90),25,rtl=False,anchor='lm')
    txt(d,'FREE TOOLS',(654,90),19,LIME,rtl=False,anchor='rm')
    txt(d,tag,(360,165),20,LIME,rtl=False)
    txt(d,title,(360,240),43 if len(title)>22 else 50)
    txt(d,subtitle,(360,315),33,LIME)
    rr(d,(44,373,676,988),32,'#153e34',outline='#577a64',width=2)
    if screenshot:
        sc=Image.open(TMP/(screenshot+'.png')).convert('RGB')
        if screenshot.endswith('-form') and sc.height>sc.width*1.6:
            sc=sc.crop((0,0,sc.width,int(sc.width*1.6)))
        sc.thumbnail((580,560),Image.Resampling.LANCZOS)
        x,y=(720-sc.width)//2,393+(575-sc.height)//2
        im.paste(sc,(x,y))
    else:
        rr(d,(180,490,540,838),38,LIME)
        txt(d,'01' if idx==0 else 'GO',(360,618),100,INK,rtl=False)
        txt(d,'مجاناً',(360,750),46,INK)
    txt(d,'شرح عملي · بيانات توضيحية',(360,1025),25,MUTE)
    txt(d,'تابع أيوب ديجيتال',(360,1095),35)
    for j in range(4):rr(d,(120+j*122,1155,232+j*122,1165),5,LIME if j<=idx else '#456358')
    return im
for key,tag,scenes in videos:
    clips=[]
    for i,(title,subtitle,narration,screenshot) in enumerate(scenes):
        stem=TMP/(key+'-'+str(i)); image=str(stem)+'.png'; wav=str(stem)+'.wav'; clip=str(stem)+'.mp4'
        frame(tag,title,subtitle,screenshot,i).save(image)
        run(['python','-m','piper','-m','ar_JO-kareem-medium','-f',wav,'--',narration])
        with wave.open(wav) as audio:
            seconds=audio.getnframes()/audio.getframerate()
            assert 1<seconds<25
        duration=math.ceil((seconds+.75)*30)/30
        run(['ffmpeg','-hide_banner','-loglevel','error','-y','-loop','1','-framerate','30','-i',image,'-i',wav,'-af','adelay=250:all=1,apad,loudnorm=I=-16:TP=-1.5:LRA=11','-t',str(duration),'-c:v','libx264','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-c:a','aac','-b:a','112k','-ar','44100','-ac','2','-movflags','+faststart',clip])
        clips.append(clip)
    listing=TMP/(key+'.txt');listing.write_text(''.join("file '"+x+"'\n" for x in clips))
    target=OUT/(key+'-tutorial-ar.mp4')
    run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(listing),'-c','copy','-movflags','+faststart',str(target)])
    meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(target)]))
    assert 3<float(meta['format']['duration'])<=90
    assert any(s['codec_type']=='audio' for s in meta['streams'])
    assert any(s['codec_type']=='video' and s['width']==720 and s['height']==1280 for s in meta['streams'])
    print(key,meta['format']['duration'],meta['format']['size'],flush=True)
