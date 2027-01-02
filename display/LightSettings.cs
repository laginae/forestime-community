// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Security.Cryptography;
using System.Text;

namespace Forestime.Light
{
    // 仅保留已确认的本机偏好。没有应用窗口身份、原始曲线、热键授权或上次是否在调光。
    [DataContract]
    internal sealed class LightSettings
    {
        [DataMember] public bool English, Research;
        [DataMember] public Dictionary<string, LightProfile> Profiles=new Dictionary<string,LightProfile>();
        static readonly byte[] Entropy=Encoding.UTF8.GetBytes("Forestime.Light.preferences.1");
        internal static bool Valid(LightProfile p)
        {
            return p!=null && Enum.IsDefined(typeof(LightMode),p.Mode) &&
                InRange(p.Percent,p.Kelvin) && InRange(p.DayPercent,p.DayKelvin) && InRange(p.NightPercent,p.NightKelvin) &&
                p.DayStart>=0 && p.NightStart>=0 && p.DayStart<1440 && p.NightStart<1440 &&
                (!p.Schedule || p.DayStart!=p.NightStart);
        }
        internal static bool ValidStamp(LightProfile p)
        {
            return p.GammaStamp==null||(p.Mode==LightMode.Gamma&&SafeKey(p.GammaStamp));
        }
        static bool InRange(int p,int k){return p>=40 && p<=100 && k>=3000 && k<=6500;}
        static void PlainFile(string file)
        {
            if(File.Exists(file)&&(File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)
                throw new IOException("Linked preference file.");
        }
        static void PlainFolder(string path)
        {
            var info=new DirectoryInfo(path);
            if(info.Exists && (info.Attributes & FileAttributes.ReparsePoint)!=0)throw new IOException("Linked preference folder.");
        }
        internal static LightSettings Read(string folder,out bool failed)
        {
            failed=false;
            try {
                PlainFolder(folder);
                string name=Path.Combine(folder,"light-v1.protected");
                PlainFile(name);
                var f=new FileInfo(name);
                if(!f.Exists)return new LightSettings();
                if(f.Length<32 || f.Length>65536)throw new InvalidDataException();
                byte[] plain=ProtectedData.Unprotect(File.ReadAllBytes(name),Entropy,DataProtectionScope.CurrentUser);
                using(var data=new MemoryStream(plain)){
                    var p=(LightSettings)new DataContractJsonSerializer(typeof(LightSettings)).ReadObject(data);
                    if(p==null||p.Profiles==null||p.Profiles.Count>24)throw new InvalidDataException();
                    foreach(var pair in p.Profiles){
                        if(!SafeKey(pair.Key)||!Valid(pair.Value))throw new InvalidDataException();
                        if(!ValidStamp(pair.Value))pair.Value.GammaStamp=null;
                    }
                    return p;
                }
            } catch(Exception){failed=true;return new LightSettings();}
        }
        internal static bool SafeKey(string key)
        {
            return key!=null && System.Text.RegularExpressions.Regex.IsMatch(key,"^[0-9a-f]{32}\\z");
        }
        internal bool Write(string folder)
        {
            string tmp=null;
            try {
                if(Profiles.Count>24)return false;
                foreach(var pair in Profiles)if(!SafeKey(pair.Key)||!Valid(pair.Value)||!ValidStamp(pair.Value))return false;
                PlainFolder(folder);
                Directory.CreateDirectory(folder);
                var target=Path.Combine(folder,"light-v1.protected");
                PlainFile(target);
                tmp=Path.Combine(folder,"pref-"+Guid.NewGuid().ToString("N")+".tmp");
                using(var buffer=new MemoryStream()){
                    new DataContractJsonSerializer(typeof(LightSettings)).WriteObject(buffer,this);
                    byte[] sealedBytes=ProtectedData.Protect(buffer.ToArray(),Entropy,DataProtectionScope.CurrentUser);
                    using(var file=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                        file.Write(sealedBytes,0,sealedBytes.Length);file.Flush(true);
                    }
                }
                if(File.Exists(target))File.Replace(tmp,target,null);else File.Move(tmp,target);
                tmp=null;return true;
            }catch(Exception){return false;}
            finally{if(tmp!=null)try{File.Delete(tmp);}catch{}}
        }
    }
}
