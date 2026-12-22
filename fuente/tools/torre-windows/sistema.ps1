# foto <archivo>: captura la pantalla en JPG chico · teclas <texto>: escribe en la ventana activa · ventanas: lista los títulos
param($que, $dato)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
if ($que -eq 'teclas') { [Windows.Forms.SendKeys]::SendWait($dato) }
if ($que -eq 'ventanas') { Get-Process | Where-Object MainWindowTitle | ForEach-Object { "$($_.ProcessName): $($_.MainWindowTitle)" } }
if ($que -eq 'foto') {
  $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size)
  $w = [Math]::Min(1000, $b.Width); $s = New-Object Drawing.Bitmap $i, $w, ([int]($b.Height * $w / $b.Width)); $s.Save($dato, [Drawing.Imaging.ImageFormat]::Jpeg)
}
