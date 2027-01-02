// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;

namespace Forestime
{
    // Records are keyed only by known cue fingerprints. Never accept a filename or free text.
    internal sealed partial class CoachVoicePack
    {
        internal sealed class VoicePreview
        {
            internal bool English,Guide;
            internal string Tone;
            internal int Count,Total;
        }
        Dictionary<string,Cue> PortableKeys(bool english,bool guide,string tone)
        {
            if(!ValidVoice(tone,english))throw new InvalidDataException();
            var result=new Dictionary<string,Cue>(StringComparer.Ordinal);
            foreach(var id in RestSpeech.CueKeys.Where(x=>Guide(x)==guide)){
                var cue=new Cue(id,english,tone,Folder(english,guide));
                result[LocalFiles.Utf8.GetString(cue.Entropy)]=cue;
            }
            return result;
        }

        internal byte[] WritePortable(bool english,bool guide)
        {
            if(Interlocked.CompareExchange(ref writing,1,0)!=0)throw new IOException();
            try{
                string tone=Voice(english,guide);
                var keys=PortableKeys(english,guide,tone);
                using(var buffer=new MemoryStream())
                using(var writer=new BinaryWriter(buffer,LocalFiles.Utf8,true)){
                    try{
                        writer.Write(0x31435446); // FTC1
                        writer.Write(english);writer.Write(guide);
                        var label=LocalFiles.Utf8.GetBytes(tone);writer.Write(label.Length);writer.Write(label);
                        foreach(var pair in keys){
                            DataTransfer.RegularPath(pair.Value.File);
                            var clip=ReadCue(pair.Value);
                            if(clip==null)continue; // A vocabulary update may have added new prompts.
                            try{
                                if(buffer.Length+68+clip.Length>PortableArchive.MaxBytes)throw new InvalidDataException();
                                writer.Write(pair.Value.Entropy);writer.Write(clip.Length);writer.Write(clip);
                            }finally{PortableArchive.Wipe(clip);}
                        }
                        var bytes=buffer.ToArray();
                        try{InspectVoice(bytes);return bytes;}catch{PortableArchive.Wipe(bytes);throw;}
                    }finally{Array.Clear(buffer.GetBuffer(),0,(int)buffer.Length);}
                }
            }finally{Interlocked.Exchange(ref writing,0);}
        }

        static byte[] Chunk(BinaryReader reader,int size,int limit)
        {
            if(size<=0||size>limit||size>reader.BaseStream.Length-reader.BaseStream.Position)throw new InvalidDataException();
            return reader.ReadBytes(size);
        }
        internal VoicePreview InspectVoice(byte[] bytes){return ScanPortable(bytes,null);}
        VoicePreview ScanPortable(byte[] bytes,Action<Cue,byte[]> save)
        {
            using(var stream=new MemoryStream(bytes,false))
            using(var reader=new BinaryReader(stream)){
                if(reader.ReadInt32()!=0x31435446)throw new InvalidDataException();
                byte language=reader.ReadByte(),type=reader.ReadByte();
                if(language>1||type>1)throw new InvalidDataException();
                var result=new VoicePreview{English=language==1,Guide=type==1,
                    Tone=LocalFiles.Utf8.GetString(Chunk(reader,reader.ReadInt32(),128))};
                var keys=PortableKeys(result.English,result.Guide,result.Tone);
                result.Total=keys.Count;
                while(stream.Position<stream.Length){
                    var key=LocalFiles.Utf8.GetString(Chunk(reader,64,64));
                    Cue cue;if(!keys.TryGetValue(key,out cue))throw new InvalidDataException();
                    keys.Remove(key);
                    byte[] clip=Chunk(reader,reader.ReadInt32(),ClipLimit);
                    try{
                        SageVoiceAudio.Validate(clip,18);
                        if(save!=null)save(cue,clip);
                    }finally{PortableArchive.Wipe(clip);}
                    result.Count++;
                }
                if(result.Count==0)throw new InvalidDataException();
                return result;
            }
        }

        // Existing clips and drafts always win. Activate a voice only after the whole vocabulary
        // passes readback. A partial transfer is useful as an offline cache for a later update.
        internal int ImportVoice(byte[] bytes,bool activate)
        {
            if(Interlocked.CompareExchange(ref writing,1,0)!=0)throw new IOException();
            var added=new List<string>();
            try{
                var result=InspectVoice(bytes);
                if(activate&&result.Count!=result.Total)throw new InvalidDataException();
                string folder=Folder(result.English,result.Guide);
                DataTransfer.RegularPath(folder);CheckStorage(folder);
                ScanPortable(bytes,delegate(Cue cue,byte[] clip){
                    DataTransfer.RegularPath(cue.File);
                    if(!File.Exists(cue.File)){SaveCue(cue,clip);added.Add(cue.File);}
                    var read=ReadCue(cue);
                    if(read==null)throw new InvalidDataException();
                    PortableArchive.Wipe(read);
                });
                if(activate)Activate(result.English,result.Tone,new List<bool>{result.Guide},CancellationToken.None);
                return added.Count;
            }catch{
                foreach(string path in added){
                    try{DataTransfer.RegularPath(path);File.Delete(path);}
                    catch(Exception ex){if(!StorageError(ex))throw;}
                }
                throw;
            }finally{Interlocked.Exchange(ref writing,0);}
        }
    }
}
