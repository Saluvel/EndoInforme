# clic <x;y> · foto <archivo>: captura la pantalla en JPG chico · teclas <texto>: escribe en la ventana activa · ventanas: lista los títulos
param($que, $dato)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
if ($que -eq 'clic') { # x,y en fracción de la pantalla
  Add-Type -Name U -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, int e);'
  $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $xy = $dato.Split(';'); $inv = [Globalization.CultureInfo]::InvariantCulture
  [W.U]::SetCursorPos([int]([double]::Parse($xy[0], $inv) * $b.Width), [int]([double]::Parse($xy[1], $inv) * $b.Height)) | Out-Null; Start-Sleep -Milliseconds 200
  [W.U]::mouse_event(2, 0, 0, 0, 0); Start-Sleep -Milliseconds 80; [W.U]::mouse_event(4, 0, 0, 0, 0)
}
if ($que -eq 'activa') {
  Add-Type -Name F -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);' -UsingNamespace System.Text
  $t = New-Object Text.StringBuilder 300; [W.F]::GetWindowText([W.F]::GetForegroundWindow(), $t, 300) | Out-Null; $t.ToString()
}
if ($que -eq 'teclas') { [Windows.Forms.SendKeys]::SendWait($dato) }
if ($que -eq 'ventanas') { Get-Process | Where-Object MainWindowTitle | ForEach-Object { "$($_.ProcessName): $($_.MainWindowTitle)" } }
if ($que -eq 'foto') {
  $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size)
  $w = [Math]::Min(1000, $b.Width); $s = New-Object Drawing.Bitmap $i, $w, ([int]($b.Height * $w / $b.Width)); $s.Save($dato, [Drawing.Imaging.ImageFormat]::Jpeg)
}
