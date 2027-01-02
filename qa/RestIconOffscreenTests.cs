// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;

static class RestIconOffscreenTests
{
    static int assertions;
    static void Assert(bool condition, string message) { assertions++; if (!condition) throw new Exception(message); }
    static Brush Brush(string value) { return (Brush)new BrushConverter().ConvertFromString(value); }
    static T Descendant<T>(DependencyObject parent) where T : DependencyObject
    {
        for (int i = 0; i < VisualTreeHelper.GetChildrenCount(parent); i++)
        {
            DependencyObject child = VisualTreeHelper.GetChild(parent, i);
            T match = child as T;
            if (match != null) return match;
            match = Descendant<T>(child);
            if (match != null) return match;
        }
        return null;
    }

    static void Arrange(Grid scene)
    {
        scene.Measure(new Size(scene.Width, scene.Height));
        scene.Arrange(new Rect(0, 0, scene.Width, scene.Height));
        scene.UpdateLayout();
    }

    static void Save(Grid scene, string path)
    {
        RenderTargetBitmap bitmap = new RenderTargetBitmap((int)(scene.Width * 3), (int)(scene.Height * 3), 288, 288, PixelFormats.Pbgra32);
        bitmap.Render(scene);
        PngBitmapEncoder png = new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(bitmap));
        using (FileStream file = File.Create(path)) png.Save(file);
    }

    static void CheckTheme(Assembly app, string output, bool natural)
    {
        var loader=app.GetType("Forestime.DesktopViews",true).GetMethod("Load", BindingFlags.Static | BindingFlags.NonPublic);
        var mini=(Window)loader.MakeGenericMethod(typeof(Window)).Invoke(null,new object[]{"MiniWidget"});
        Assert(mini!=null,"Mini window loaded from the current build");
        Button next = (Button)mini.FindName("MiniNext");
        Button toggle = (Button)mini.FindName("MiniToggle");
        Button close = (Button)mini.FindName("MiniClose");
        Border surface = (Border)mini.FindName("WidgetSurface");
        TextBlock time = (TextBlock)mini.FindName("MiniTime");
        TextBlock caption = (TextBlock)mini.FindName("MiniCaption");
        Assert(next != null && next.ContentTemplate != null, "Mini button must have the icon template");

        ((StackPanel)mini.FindName("MiniControls")).Visibility = Visibility.Visible;
        next.Visibility = Visibility.Visible;
        next.Content = "休";
        toggle.Content = "Ⅱ";
        time.Text = "23:18";
        caption.Text = "专注进行中";
        if (natural)
        {
            surface.Background = Brush("#CCF7F9F1");
            surface.BorderBrush = Brush("#D9E0D2");
            time.Foreground = Brush("#29473D");
            caption.Foreground = Brush("#738267");
            ((Ellipse)mini.FindName("MiniTrack")).Stroke = Brush("#DCE4D4");
            ((System.Windows.Shapes.Path)mini.FindName("MiniLeaf")).Fill = Brush("#6F9463");
            toggle.Foreground = next.Foreground = close.Foreground = Brush("#60795B");
        }
        FrameworkElement content = (FrameworkElement)mini.Content;
        mini.Content = null;
        Grid scene = new Grid { Width = mini.Width, Height = mini.Height, Background = Brush("#E7EBE2") };
        scene.Children.Add(content);
        Arrange(scene);
        ContentPresenter presenter = Descendant<ContentPresenter>(next);
        Assert(presenter != null, "Mini button must apply its content presenter offscreen");
        FrameworkElement rest = (FrameworkElement)next.ContentTemplate.FindName("RestGlyph", presenter);
        FrameworkElement resume = (FrameworkElement)next.ContentTemplate.FindName("ContinueGlyph", presenter);
        System.Windows.Shapes.Path cup = (System.Windows.Shapes.Path)next.ContentTemplate.FindName("RestCupPath", presenter);
        Assert(rest != null && resume != null && cup != null, "Icon template must contain both control states");
        Assert(rest.Visibility == Visibility.Visible && resume.Visibility == Visibility.Collapsed, "Work state must display the cup icon");
        SolidColorBrush stroke = cup.Stroke as SolidColorBrush;
        SolidColorBrush foreground = next.Foreground as SolidColorBrush;
        Assert(stroke != null && foreground != null && stroke.Color == foreground.Color, "Icon must follow the button color in both themes");
        Assert(!rest.IsHitTestVisible && next.IsEnabled, "The icon must not intercept the surrounding button's input");
        Save(scene, System.IO.Path.Combine(output, natural ? "natural.png" : "dark.png"));

        next.Content = "»";
        Arrange(scene);
        presenter = Descendant<ContentPresenter>(next);
        rest = (FrameworkElement)next.ContentTemplate.FindName("RestGlyph", presenter);
        resume = (FrameworkElement)next.ContentTemplate.FindName("ContinueGlyph", presenter);
        Assert(rest.Visibility == Visibility.Collapsed && resume.Visibility == Visibility.Visible, "Break state must display the continue symbol");
        Save(scene, System.IO.Path.Combine(output, natural ? "natural-continue.png" : "dark-continue.png"));
    }

    [STAThread]
    static int Main(string[] args)
    {
        try
        {
            Directory.CreateDirectory(args[1]);
            Application app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            Assembly assembly = Assembly.LoadFrom(System.IO.Path.GetFullPath(args[0]));
            CheckTheme(assembly, args[1], false);
            CheckTheme(assembly, args[1], true);
            Console.WriteLine("PASS: " + assertions + " offscreen checks; dark and natural previews generated without showing a window.");
            return 0;
        }
        catch (Exception ex) { Console.Error.WriteLine("FAIL: " + ex); return 1; }
    }
}
