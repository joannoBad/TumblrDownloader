using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

class Host {
    public class Request {
        public string action, root, source, token;
        public string[] folders;
    }
    static string ImageExtension(string path) {
        byte[] b;
        using (var input = new BinaryReader(File.OpenRead(path))) {
            b = input.ReadBytes(16);
        }
        if (b.Length < 12) return null;
        string header = Encoding.ASCII.GetString(b);
        if (b[0]==0xff && b[1]==0xd8 && b[2]==0xff) return ".jpg";
        if (b[0]==0x89 && header.Substring(1,7)=="PNG\r\n\x1a\n") return ".png";
        if (header.Substring(0,6)=="GIF87a" || header.Substring(0,6)=="GIF89a") return ".gif";
        if (header.Substring(0,4)=="RIFF" && header.Substring(8,4)=="WEBP") return ".webp";
        if (header.Substring(4,8)=="ftypavif" || header.Substring(4,8)=="ftypavis") return ".avif";
        return null;
    }
    static string Execute(Request r) {
        if (r.action == "ping") return "ready";
        if (r.action != "move" || !Regex.IsMatch(r.token, "^[a-f0-9]{32}$"))
            throw new Exception("Invalid request");
        string source = Path.GetFullPath(r.source);
        string prefix = "td_" + r.token + "_";
        string name = Path.GetFileName(source);
        if (!name.StartsWith(prefix, StringComparison.Ordinal) ||
            !Regex.IsMatch(source, @"^[A-Za-z]:\\") || source.Substring(2).Contains(":") ||
            !Regex.IsMatch(r.root, @"^[A-Za-z]:\\") || r.root.Substring(2).Contains(":"))
            throw new Exception("Invalid path");
        name = name.Substring(prefix.Length);
        if (!Regex.IsMatch(name, @"^\d+_\d+_") || (File.GetAttributes(source) & FileAttributes.ReparsePoint) != 0)
            throw new Exception("Invalid file");
        string ext = ImageExtension(source);
        if (ext != null) name = Path.ChangeExtension(name, ext);
        string dir = Path.GetFullPath(r.root);
        foreach (string part in r.folders) {
            if (String.IsNullOrWhiteSpace(part) || part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
                part.EndsWith(".") || part.EndsWith(" ")) throw new Exception("Invalid folder");
            dir = Path.Combine(dir,part);
        }
        Directory.CreateDirectory(dir);
        for (int i=0; i<10000; i++) {
            string target = Path.Combine(dir, i==0 ? name :
                Path.GetFileNameWithoutExtension(name)+" ("+i+")"+Path.GetExtension(name));
            try { File.Move(source,target); return target; }
            catch (IOException) { if (!File.Exists(target)) throw; }
        }
        throw new IOException("Too many copies");
    }
    static void Main() {
        var json = new JavaScriptSerializer();
        var input = new BinaryReader(Console.OpenStandardInput());
        var output = new BinaryWriter(Console.OpenStandardOutput());
        int size = input.ReadInt32();
        if (size < 1 || size > 65536) return;
        string result;
        try {
            var req = json.Deserialize<Request>(Encoding.UTF8.GetString(input.ReadBytes(size)));
            result = json.Serialize(new {ok=true, path=Execute(req)});
        } catch (Exception e) { result=json.Serialize(new {ok=false,error=e.Message}); }
        byte[] bytes = Encoding.UTF8.GetBytes(result);
        output.Write(bytes.Length);
        output.Write(bytes);
        output.Flush();
    }
}
