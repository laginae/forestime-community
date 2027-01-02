// SPDX-License-Identifier: MPL-2.0
using System;
using System.Windows;
using System.Windows.Markup;

namespace Forestime
{
    // SDK 在构建时编译六个视图。无 SDK 的便携构建读取同一份内嵌 XAML。
    internal static class DesktopViews
    {
        internal static T Load<T>(string name) where T : FrameworkElement
        {
#if FORESTIME_BAML
            // 限定本程序集的版本，防止同进程内打开旧版作兼容性检查时解析到旧版视图。
            var assembly = typeof(DesktopViews).Assembly.GetName();
            var uri = new Uri("/" + assembly.Name + ";v" + assembly.Version +
                ";component/src/" + name + ".xaml", UriKind.Relative);
            return (T)Application.LoadComponent(uri);
#else
            using(var input = typeof(DesktopViews).Assembly.GetManifestResourceStream("Forestime." + name + ".xaml"))
            {
                if (input == null) throw new InvalidOperationException("Missing view " + name);
                return (T)XamlReader.Load(input);
            }
#endif
        }
    }
}
