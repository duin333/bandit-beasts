param([Parameter(Mandatory=$true)][string]$Portable)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDeviceEnumerator {
    void EnumAudioEndpoints(int flow, uint mask, out IntPtr devices);
    void GetDefaultAudioEndpoint(int flow, int role, out IDevice device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDevice {
    void Activate(ref Guid cls, int context, IntPtr parameters, [MarshalAs(UnmanagedType.IUnknown)] out object result);
}
[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISessionManager {
    void GetAudioSessionControl(IntPtr id, int flags, out IntPtr control);
    void GetSimpleAudioVolume(IntPtr id, int flags, out IntPtr volume);
    void GetSessionEnumerator(out ISessions sessions);
}
[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISessions {
    void GetCount(out int count);
    void GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
}
[ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IControl2 {
    void GetState(out int state);
    void GetDisplayName(out IntPtr value);
    void SetDisplayName(IntPtr value, IntPtr context);
    void GetIconPath(out IntPtr value);
    void SetIconPath(IntPtr value, IntPtr context);
    void GetGroupingParam(out Guid value);
    void SetGroupingParam(ref Guid value, IntPtr context);
    void RegisterAudioSessionNotification(IntPtr events);
    void UnregisterAudioSessionNotification(IntPtr events);
    void GetSessionIdentifier(out IntPtr value);
    void GetSessionInstanceIdentifier(out IntPtr value);
    [PreserveSig] int GetProcessId(out int id);
}
[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMeter {
    void GetPeakValue(out float peak);
}
public static class AudioSessionMeter {
    public static void Sample(string portable) {
        var cls = new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E");
        var enumerator = (IDeviceEnumerator)Activator.CreateInstance(Type.GetTypeFromCLSID(cls));
        IDevice device;
        enumerator.GetDefaultAudioEndpoint(0, 1, out device);
        Guid managerId = typeof(ISessionManager).GUID;
        object instance;
        device.Activate(ref managerId, 23, IntPtr.Zero, out instance);
        var manager = (ISessionManager)instance;
        string root = Path.GetFullPath(portable).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        Console.WriteLine("ready");
        var start = Stopwatch.StartNew();
        while (start.ElapsedMilliseconds < 13500) {
            ISessions sessions;
            manager.GetSessionEnumerator(out sessions);
            try {
                int count; sessions.GetCount(out count);
                for (int index = 0; index < count; index++) {
                    object session; sessions.GetSession(index, out session);
                    try {
                        var control = session as IControl2;
                        var meter = session as IMeter;
                        int id;
                        if (control == null || meter == null || control.GetProcessId(out id) != 0 || id <= 0) continue;
                        string path;
                        try { using (var process = Process.GetProcessById(id)) path = process.MainModule.FileName; }
                        catch { continue; }
                        if (!path.StartsWith(root, StringComparison.OrdinalIgnoreCase)) continue;
                        float peak; meter.GetPeakValue(out peak);
                        Console.WriteLine(start.ElapsedMilliseconds + " " + peak.ToString(System.Globalization.CultureInfo.InvariantCulture));
                    } finally { Marshal.ReleaseComObject(session); }
                }
            } finally { Marshal.ReleaseComObject(sessions); }
            Thread.Sleep(25);
        }
    }
}
'@
[AudioSessionMeter]::Sample($Portable)
