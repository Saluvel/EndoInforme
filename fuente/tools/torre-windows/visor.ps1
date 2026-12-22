# Ventana simulada del programa de la torre: círculos en movimiento sobre fondo rojizo
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$f = New-Object Windows.Forms.Form; $f.Text = 'Visor Torre'; $f.Width = 900; $f.Height = 600; $f.StartPosition = 'Manual'; $f.Left = 40; $f.Top = 40
$f.BackColor = [Drawing.Color]::FromArgb(200, 90, 80); $p = New-Object Windows.Forms.Panel; $p.Width = 160; $p.Height = 160; $p.Top = 180; $p.BackColor = [Drawing.Color]::FromArgb(110, 20, 30); $f.Controls.Add($p)
$script:x = 0; $t = New-Object Windows.Forms.Timer; $t.Interval = 60; $t.Add_Tick({ $script:x = ($script:x + 12) % 700; $p.Left = $script:x }); $t.Start()
[Windows.Forms.Application]::Run($f)
