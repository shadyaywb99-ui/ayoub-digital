using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace NovaRow {
    // No tray, startup registration, keyboard hooks, network requests or visible container.
    sealed class NovaCat : Form {
        const int W=176,H=138, ULW_ALPHA=2, WS_EX_LAYERED=0x80000, WS_EX_TOOLWINDOW=0x80;
        const string ChatUrl="https://nova-row-ai-companion.activeanchor66.chatgpt.site/?lang=ar";
        readonly Timer timer=new Timer();
        readonly Random random=new Random();
        readonly Stopwatch clock=Stopwatch.StartNew();
        readonly ContextMenuStrip menu=new ContextMenuStrip();
        readonly ToolStripMenuItem automatic=new ToolStripMenuItem("المشي التلقائي");
        readonly ToolStripMenuItem pin=new ToolStripMenuItem("تبقى فوق النوافذ");
        Bitmap canvas;
        bool dragging, moved, walking, faceLeft, menuOpen;
        Point anchorMouse, anchorWindow;
        double x,y,goalX,goalY,phase,holdUntil,blinkAt,blinkEnd,last;
        protected override CreateParams CreateParams { get { var cp=base.CreateParams; cp.ExStyle|=WS_EX_LAYERED|WS_EX_TOOLWINDOW; return cp; } }
        protected override bool ShowWithoutActivation { get { return true; } }

        public NovaCat() {
            Text="NOVA Cat"; FormBorderStyle=FormBorderStyle.None; ShowInTaskbar=false;
            StartPosition=FormStartPosition.Manual; ClientSize=new Size(W,H); TopMost=true;
            AutoScaleMode=AutoScaleMode.None; KeyPreview=true;
            canvas=new Bitmap(W,H,PixelFormat.Format32bppPArgb);
            Rectangle work=Screen.PrimaryScreen.WorkingArea;
            Location=new Point(work.Right-W-30,work.Bottom-H-30);
            x=Left;y=Top;goalX=x;goalY=y;holdUntil=1.5;blinkAt=2.2;
            automatic.CheckOnClick=true;automatic.Checked=true;
            automatic.CheckedChanged+=delegate { walking=false;holdUntil=clock.Elapsed.TotalSeconds+.3; };
            pin.CheckOnClick=true;pin.Checked=true;pin.CheckedChanged+=delegate { TopMost=pin.Checked; };
            menu.RightToLeft=RightToLeft.Yes;
            menu.Items.Add(new ToolStripMenuItem("فتح محادثة نوفا",null,delegate { OpenChat(); }));
            menu.Items.Add(automatic); menu.Items.Add(pin);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(new ToolStripMenuItem("إغلاق القطة",null,delegate { Close(); }));
            menu.Opening+=delegate { menuOpen=true;walking=false; };
            menu.Closed+=delegate { menuOpen=false;holdUntil=clock.Elapsed.TotalSeconds+3; };
            MouseDown+=Down;MouseMove+=DragCat;MouseUp+=Up;
            MouseCaptureChanged+=delegate { if(!Capture&&dragging){dragging=false;walking=false;holdUntil=clock.Elapsed.TotalSeconds+4;} };
            MouseDoubleClick+=delegate(object s,MouseEventArgs e) { if(e.Button==MouseButtons.Left&&!moved)OpenChat(); };
            KeyDown+=delegate(object s,KeyEventArgs e) { if(e.KeyCode==Keys.Escape)Close(); };
            timer.Interval=33;timer.Tick+=delegate { Step(); };
        }

        protected override void OnShown(EventArgs e) { base.OnShown(e); DrawFrame(0); last=clock.Elapsed.TotalSeconds; timer.Start(); }
        // The entire visible window is the alpha silhouette of the cat; transparent pixels pass mouse input through.
        void Down(object sender,MouseEventArgs e) {
            if(e.Button!=MouseButtons.Left)return;
            dragging=true;moved=false;walking=false;anchorMouse=MousePosition;anchorWindow=Location;Capture=true;
        }
        void DragCat(object sender,MouseEventArgs e) {
            if(!dragging)return;
            Point p=MousePosition;int dx=p.X-anchorMouse.X,dy=p.Y-anchorMouse.Y;
            if(Math.Abs(dx)+Math.Abs(dy)>4)moved=true;
            if(!moved)return;
            Rectangle work=Screen.FromPoint(p).WorkingArea;
            x=Clamp(anchorWindow.X+dx,work.Left,Math.Max(work.Left,work.Right-W));
            y=Clamp(anchorWindow.Y+dy,work.Top,Math.Max(work.Top,work.Bottom-H));
            DrawFrame(clock.Elapsed.TotalSeconds);
        }
        void Up(object sender,MouseEventArgs e) {
            if(e.Button==MouseButtons.Left){dragging=false;Capture=false;walking=false;holdUntil=clock.Elapsed.TotalSeconds+4;}
            else if(e.Button==MouseButtons.Right){walking=false;holdUntil=clock.Elapsed.TotalSeconds+4;menu.Show(Cursor.Position);}
        }
        void OpenChat() {
            walking=false;holdUntil=clock.Elapsed.TotalSeconds+5;
            try { Process.Start(new ProcessStartInfo(ChatUrl){UseShellExecute=true}); }
            catch(Exception e) { MessageBox.Show("Could not open NOVA AI: "+e.Message); }
        }
        static double Clamp(double v,double lo,double hi){return Math.Max(lo,Math.Min(hi,v));}
        void ChooseGoal(Rectangle work,double now){
            // Short strolls, not constant motion; never walk onto the taskbar.
            double angle=random.NextDouble()*Math.PI*2;
            double distance=90+random.NextDouble()*190;
            goalX=Clamp(x+Math.Cos(angle)*distance,work.Left,Math.Max(work.Left,work.Right-W));
            goalY=Clamp(y+Math.Sin(angle)*distance,work.Top,Math.Max(work.Top,work.Bottom-H));
            if(Math.Abs(goalX-x)+Math.Abs(goalY-y)<25){holdUntil=now+1;return;}
            faceLeft=goalX<x;walking=true;
        }
        void Step(){
            double now=clock.Elapsed.TotalSeconds,dt=Clamp(now-last,0,.1);last=now;
            Rectangle work=Screen.FromPoint(new Point((int)x+W/2,(int)y+H/2)).WorkingArea;
            if(!dragging){
                x=Clamp(x,work.Left,Math.Max(work.Left,work.Right-W));
                y=Clamp(y,work.Top,Math.Max(work.Top,work.Bottom-H));
            }
            Point mouse=MousePosition;
            // Stops near the pointer so the cat remains easy to catch and drag.
            bool near=mouse.X>=x-28&&mouse.X<=x+W+28&&mouse.Y>=y-28&&mouse.Y<=y+H+28;
            if(dragging||menuOpen||near||!automatic.Checked){walking=false;if(near)holdUntil=now+1.6;}
            else {
                if(!walking&&now>=holdUntil)ChooseGoal(work,now);
                if(walking){
                    double dx=goalX-x,dy=goalY-y,d=Math.Sqrt(dx*dx+dy*dy),speed=51;
                    if(d<3){walking=false;holdUntil=now+2.5+random.NextDouble()*4;}
                    else {double step=Math.Min(d,speed*dt);x+=dx/d*step;y+=dy/d*step;phase+=dt*10;}
                }
            }
            if(now>=blinkAt){blinkEnd=now+.16;blinkAt=now+3+random.NextDouble()*4;}
            DrawFrame(now);
        }
        static Color C(int r,int g,int b){return Color.FromArgb(r,g,b);}
        static void Ellipse(Graphics g,Color c,float x,float y,float w,float h){using(var b=new SolidBrush(c))g.FillEllipse(b,x,y,w,h);}
        static void Oval(Graphics g,Color top,Color bottom,float x,float y,float w,float h){
            RectangleF r=new RectangleF(x,y,w,h);
            using(var b=new LinearGradientBrush(r,top,bottom,LinearGradientMode.Vertical))g.FillEllipse(b,r);
        }
        static void PathFill(Graphics g,GraphicsPath p,Color a,Color b){
            RectangleF box=p.GetBounds();
            using(var fill=new LinearGradientBrush(box,a,b,LinearGradientMode.Vertical))g.FillPath(fill,p);
        }
        static void Stroke(Graphics g,Color c,float width,PointF a,PointF b,PointF c1,PointF d){
            using(var pen=new Pen(c,width)){pen.StartCap=LineCap.Round;pen.EndCap=LineCap.Round;g.DrawBezier(pen,a,b,c1,d);}
        }
        static PointF P(float x,float y){return new PointF(x,y);}
        static GraphicsPath Ear(float x,float y,bool flip){
            var p=new GraphicsPath();
            float s=flip?-1:1;
            p.StartFigure();p.AddBezier(x,y,x+s*2,y-14,x+s*3,y-31,x+s*9,y-31);
            p.AddBezier(x+s*9,y-31,x+s*15,y-33,x+s*26,y-11,x+s*30,y+1);p.CloseFigure();return p;
        }
        void DrawFrame(double now){
            if(canvas==null||!IsHandleCreated)return;
            Color dark=C(33,46,71), mid=C(102,131,159), light=C(233,242,249), silver=C(188,211,228), mint=C(113,244,218), mintDark=C(48,155,143);
            float bob=walking?(float)(Math.Abs(Math.Sin(phase))*-3):(float)(Math.Sin(now*2)*.7);
            float swing=(float)(Math.Sin(now*2.7)*7);
            float stride=walking?(float)(Math.Sin(phase)*5):0;
            using(Graphics g=Graphics.FromImage(canvas)){
                g.CompositingMode=CompositingMode.SourceCopy;g.Clear(Color.Transparent);g.CompositingMode=CompositingMode.SourceOver;
                g.SmoothingMode=SmoothingMode.AntiAlias;g.PixelOffsetMode=PixelOffsetMode.HighQuality;
                if(faceLeft){g.TranslateTransform(W,0);g.ScaleTransform(-1,1);}
                g.TranslateTransform(0,bob);
                // Tail with curved silhouette, colored tip, no separate surrounding graphics.
                Stroke(g,dark,16,P(44,91),P(4,93),P(8,41+swing),P(29,40+swing));
                Stroke(g,mid,10,P(44,90),P(7,91),P(12,43+swing),P(29,40+swing));
                Stroke(g,silver,7,P(11,60+swing*.5f),P(13,49+swing*.7f),P(20,41+swing),P(29,40+swing));
                // Far paws, body and its chest, foreground paws with alternating stride.
                Oval(g,mid,dark,45-stride,95,21,30); Oval(g,mid,dark,111+stride,95,20,30);
                Oval(g,silver,mid,35,62,107,53);
                Oval(g,light,silver,41,62,98,47);
                Oval(g,light,silver,108,76,28,34);
                Oval(g,silver,mid,55+stride,96,23,31);Oval(g,light,silver,55+stride,116,24,12);
                Oval(g,silver,mid,111-stride,96,23,31);Oval(g,light,silver,110-stride,116,25,12);
                // Large soft triangular cat ears.
                using(var e=Ear(80,40,false))PathFill(g,e,light,mid);
                using(var e=Ear(150,40,true))PathFill(g,e,light,mid);
                using(var p=new GraphicsPath()){p.AddPolygon(new PointF[]{P(85,30),P(88,16),P(103,36)});PathFill(g,p,mint,mintDark);}
                using(var p=new GraphicsPath()){p.AddPolygon(new PointF[]{P(145,30),P(142,16),P(127,36)});PathFill(g,p,mint,mintDark);}
                // Rounded cheek silhouette and face: recognizably NOVA, without words or panel.
                Oval(g,light,mid,73,30,87,59);Oval(g,light,silver,76,33,81,53);
                Oval(g,C(45,65,88),dark,82,42,69,34);
                bool blink=now<blinkEnd;
                if(blink){
                    Stroke(g,mint,2.7f,P(91,58),P(94,57),P(99,57),P(102,58));
                    Stroke(g,mint,2.7f,P(126,58),P(129,57),P(134,57),P(137,58));
                }else {
                    Ellipse(g,mint,91,49,12,16);Ellipse(g,mint,126,49,12,16);
                    Ellipse(g,C(248,255,255),94,51,3.8f,4.6f);Ellipse(g,C(248,255,255),129,51,3.8f,4.6f);
                }
                using(var p=new GraphicsPath()){p.AddPolygon(new PointF[]{P(112,66),P(119,66),P(115.5f,70)});g.FillPath(Brushes.PaleTurquoise,p);}
                using(var pen=new Pen(mint,1.3f)){g.DrawArc(pen,108,68,8,7,0,180);g.DrawArc(pen,115,68,8,7,0,180);}
                // Three tiny whisker strokes each side.
                using(var pen=new Pen(dark,1.2f)){
                    pen.StartCap=LineCap.Round;pen.EndCap=LineCap.Round;
                    g.DrawLine(pen,83,70,77,68);g.DrawLine(pen,83,73,76,74);
                    g.DrawLine(pen,148,70,154,68);g.DrawLine(pen,148,73,155,74);
                }
            }
            Present(canvas,(int)Math.Round(x),(int)Math.Round(y));
        }

        [StructLayout(LayoutKind.Sequential)] struct NativePoint { public int X,Y; public NativePoint(int x,int y){X=x;Y=y;} }
        [StructLayout(LayoutKind.Sequential)] struct NativeSize { public int CX,CY; public NativeSize(int w,int h){CX=w;CY=h;} }
        [StructLayout(LayoutKind.Sequential,Pack=1)] struct Blend { public byte Op,Flags,Alpha,Format; }
        [DllImport("user32.dll",SetLastError=true)] static extern bool UpdateLayeredWindow(IntPtr hwnd,IntPtr hdc,ref NativePoint dst,ref NativeSize size,IntPtr src,ref NativePoint srcPt,int key,ref Blend blend,int flags);
        [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr hwnd);
        [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr hwnd,IntPtr dc);
        [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
        [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
        void Present(Bitmap b,int xx,int yy){
            IntPtr dc=IntPtr.Zero,mem=IntPtr.Zero,hBitmap=IntPtr.Zero,old=IntPtr.Zero;
            try {
                dc=GetDC(IntPtr.Zero);mem=CreateCompatibleDC(dc);hBitmap=b.GetHbitmap(Color.FromArgb(0));old=SelectObject(mem,hBitmap);
                var dest=new NativePoint(xx,yy);var sz=new NativeSize(W,H);var origin=new NativePoint(0,0);
                var blend=new Blend{Op=0,Flags=0,Alpha=255,Format=1};
                if(!UpdateLayeredWindow(Handle,dc,ref dest,ref sz,mem,ref origin,0,ref blend,ULW_ALPHA)){
                    timer.Stop();MessageBox.Show("NOVA could not create the transparent window. Windows error "+Marshal.GetLastWin32Error());Close();
                }
            }finally{
                if(old!=IntPtr.Zero&&old!=new IntPtr(-1))SelectObject(mem,old);
                if(hBitmap!=IntPtr.Zero)DeleteObject(hBitmap);
                if(mem!=IntPtr.Zero)DeleteDC(mem);
                if(dc!=IntPtr.Zero)ReleaseDC(IntPtr.Zero,dc);
            }
        }
        protected override void Dispose(bool disposing){
            if(disposing){timer.Stop();timer.Dispose();menu.Dispose();if(canvas!=null){canvas.Dispose();canvas=null;}}
            base.Dispose(disposing);
        }
        [STAThread] static void Main(){
            Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
            bool created;
            using(var instance=new System.Threading.Mutex(true,"Local\\NOVA-ROW-CAT-V8",out created)){
                if(!created)return;
                Application.Run(new NovaCat());
            }
        }
    }
}
