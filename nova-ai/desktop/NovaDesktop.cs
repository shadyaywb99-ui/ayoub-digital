using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Diagnostics;
using System.Runtime.InteropServices;

namespace NovaRow {
  sealed class NovaCat : Form {
    readonly Timer timer = new Timer();
    readonly ContextMenuStrip menu = new ContextMenuStrip();
    readonly ToolStripMenuItem pin = new ToolStripMenuItem("Always on top");
    readonly Font label = new Font("Segoe UI", 9, FontStyle.Bold);
    readonly Font brand = new Font("Segoe UI", 12, FontStyle.Bold);
    bool dragging, moved;
    Point startMouse, startWindow;
    int tick;
    readonly Rectangle chat = new Rectangle(28, 148, 128, 31);
    readonly Rectangle close = new Rectangle(156, 5, 23, 24);
    const string Site = "https://nova-row-ai-companion.activeanchor66.chatgpt.site/?lang=ar&release=7";
    public NovaCat() {
      Text = "NOVA · AI"; Width=184; Height=188; FormBorderStyle=FormBorderStyle.None;
      ShowInTaskbar=false; TopMost=true; StartPosition=FormStartPosition.Manual;
      BackColor=Color.Magenta; TransparencyKey=Color.Magenta;
      DoubleBuffered=true; KeyPreview=true;
      var work=Screen.PrimaryScreen.WorkingArea; Location=new Point(work.Right-Width-18,work.Bottom-Height-18);
      pin.Checked=true; pin.CheckOnClick=true; pin.CheckedChanged += delegate { TopMost=pin.Checked; };
      menu.Items.Add(new ToolStripMenuItem("Open NOVA AI chat",null,delegate { OpenChat(); }));
      menu.Items.Add(pin); menu.Items.Add(new ToolStripMenuItem("Exit NOVA",null,delegate { Close(); })); ContextMenuStrip=menu;
      timer.Interval=60; timer.Tick += delegate { tick++; Invalidate(); }; timer.Start();
      MouseDown += Down; MouseMove += MoveCat; MouseUp += Up;
      MouseDoubleClick += delegate(object s,MouseEventArgs e) { if(e.Button==MouseButtons.Left && !close.Contains(e.Location) && !chat.Contains(e.Location)) OpenChat(); };
      KeyDown += delegate(object s, KeyEventArgs e) { if(e.KeyCode==Keys.Escape) Close(); };
    }
    void OpenChat() { try { Process.Start(new ProcessStartInfo(Site){UseShellExecute=true}); } catch(Exception e) { MessageBox.Show("Could not open NOVA AI: "+e.Message); } }
    void Down(object sender,MouseEventArgs e) {
      if(e.Button!=MouseButtons.Left || close.Contains(e.Location) || chat.Contains(e.Location)) return;
      dragging=true; moved=false; startMouse=MousePosition; startWindow=Location; Capture=true;
    }
    void MoveCat(object sender,MouseEventArgs e) {
      if(!dragging)return; var m=MousePosition; int dx=m.X-startMouse.X,dy=m.Y-startMouse.Y;
      if(Math.Abs(dx)+Math.Abs(dy)>4)moved=true;
      if(moved){var w=Screen.FromPoint(m).WorkingArea; Location=new Point(Math.Max(w.Left,Math.Min(w.Right-Width,startWindow.X+dx)),Math.Max(w.Top,Math.Min(w.Bottom-Height,startWindow.Y+dy)));}
    }
    void Up(object sender,MouseEventArgs e) {
      if(e.Button!=MouseButtons.Left)return;
      bool wasDrag=dragging&&moved; dragging=false; Capture=false;
      if(!wasDrag&&close.Contains(e.Location)) Close();
      else if(!wasDrag&&chat.Contains(e.Location))OpenChat();
    }
    static void Fill(Graphics g, Color c, int x,int y,int w,int h) { using(var b=new SolidBrush(c))g.FillEllipse(b,x,y,w,h); }
    static void Poly(Graphics g, Color c, params Point[] p){using(var b=new SolidBrush(c))g.FillPolygon(b,p);}
    static void Txt(Graphics g,string s,Font f,Color c,Rectangle r){using(var b=new SolidBrush(c))using(var a=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center})g.DrawString(s,f,b,r,a);}
    static GraphicsPath Round(Rectangle r,int rad){var p=new GraphicsPath();int d=rad*2;p.AddArc(r.Left,r.Top,d,d,180,90);p.AddArc(r.Right-d,r.Top,d,d,270,90);p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.Left,r.Bottom-d,d,d,90,90);p.CloseFigure();return p;}
    protected override void OnPaint(PaintEventArgs e){
      var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.PixelOffsetMode=PixelOffsetMode.HighQuality;
      var navy=Color.FromArgb(22,33,56);var aqua=Color.FromArgb(105,241,222);var fur=Color.FromArgb(206,221,242);var white=Color.FromArgb(244,248,255);
      int y=(int)(2*Math.Sin(tick*.14)); double sway=Math.Sin(tick*.12);
      using(var p=new Pen(navy,15)){p.StartCap=LineCap.Round;p.EndCap=LineCap.Round;g.DrawBezier(p,118,124+y,174,128+y,160+(int)(sway*10),78+y,147+(int)(sway*9),87+y);}
      using(var p=new Pen(aqua,6)){p.StartCap=LineCap.Round;p.EndCap=LineCap.Round;g.DrawBezier(p,119,124+y,174,128+y,160+(int)(sway*10),78+y,147+(int)(sway*9),87+y);}
      Fill(g,navy,40,81+y,103,63);Fill(g,fur,46,87+y,91,51);
      Poly(g,navy,new Point(45,53+y),new Point(42,14+y),new Point(77,37+y));Poly(g,navy,new Point(111,36+y),new Point(143,14+y),new Point(142,55+y));
      Poly(g,aqua,new Point(51,42+y),new Point(50,27+y),new Point(65,39+y));Poly(g,aqua,new Point(121,39+y),new Point(135,27+y),new Point(135,44+y));
      Fill(g,navy,36,35+y,111,75);Fill(g,fur,42,41+y,99,63);
      Fill(g,navy,54,49+y,75,43); bool blink=tick%89<5;
      if(blink){using(var pen=new Pen(aqua,3)){g.DrawLine(pen,65,66+y,79,66+y);g.DrawLine(pen,104,66+y,118,66+y);}}
      else {Fill(g,aqua,65,57+y,14,18);Fill(g,aqua,104,57+y,14,18);Fill(g,white,70,60+y,4,5);Fill(g,white,109,60+y,4,5);}
      Poly(g,aqua,new Point(87,78+y),new Point(97,78+y),new Point(92,83+y));using(var p=new Pen(aqua,1.8f)){g.DrawArc(p,84,79+y,8,7,0,180);g.DrawArc(p,92,79+y,8,7,0,180);}
      Fill(g,navy,50,127+y,35,18);Fill(g,navy,99,127+y,35,18);Fill(g,fur,54,129+y,27,12);Fill(g,fur,103,129+y,27,12);
      Txt(g,"NOVA",brand,navy,new Rectangle(54,99+y,75,30));using(var r=Round(chat,14))using(var b=new SolidBrush(navy))g.FillPath(b,r);Txt(g,"OPEN AI CHAT",label,aqua,chat);
      Fill(g,navy,close.X,close.Y,close.Width,close.Height);Txt(g,"×",brand,white,close);
    }
    protected override void Dispose(bool disposing){if(disposing){timer.Dispose();menu.Dispose();label.Dispose();brand.Dispose();}base.Dispose(disposing);}
    [STAThread] static void Main(){Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new NovaCat());}
  }
}
