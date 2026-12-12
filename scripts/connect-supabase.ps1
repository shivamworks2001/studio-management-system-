Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$form = New-Object System.Windows.Forms.Form
$form.Text = 'Connect StudioFlow to Supabase'
$form.Size = New-Object System.Drawing.Size(650,350)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$label = New-Object System.Windows.Forms.Label
$label.Text = '1. Copy the full connection string from Supabase and paste it below.'
$label.SetBounds(20,20,600,35)
$connection = New-Object System.Windows.Forms.TextBox
$connection.SetBounds(20,60,590,28)
$connection.UseSystemPasswordChar = $true
$label2 = New-Object System.Windows.Forms.Label
$label2.Text = '2. Enter the database password you chose when creating your Supabase project.'
$label2.SetBounds(20,105,590,35)
$password = New-Object System.Windows.Forms.TextBox
$password.SetBounds(20,145,590,28)
$password.UseSystemPasswordChar = $true
$note = New-Object System.Windows.Forms.Label
$note.Text = 'Saved only in your local .env file. No migrations or data changes are performed here.'
$note.SetBounds(20,190,590,40)
$save = New-Object System.Windows.Forms.Button
$save.Text = 'Save connection'
$save.SetBounds(420,245,190,35)
$save.Add_Click({
 try {
  $raw = $connection.Text.Trim()
  if ($raw -notmatch '^postgres(ql)?://') { throw 'Paste the full connection string starting with postgresql:// from Supabase.' }
  if ([string]::IsNullOrWhiteSpace($password.Text)) { throw 'Enter your database password.' }
  $separator = $raw.LastIndexOf('@')
  if ($separator -lt 0) { throw 'The connection string is incomplete. Copy the entire line from Supabase.' }
  $prefix = $raw.Substring(0,$separator)
  $passwordStart = $prefix.IndexOf(':', $prefix.IndexOf('://') + 3)
  if ($passwordStart -lt 0) { throw 'The connection string must include the username and password placeholder.' }
  $uri = $prefix.Substring(0,$passwordStart+1) + [Uri]::EscapeDataString($password.Text) + $raw.Substring($separator)
  $parsed = [Uri]$uri
  if ($parsed.Host -notmatch '\.pooler\.supabase\.com$' -or $parsed.Port -ne 5432) { throw 'Choose Session pooler, port 5432, in Supabase and copy that URI.' }
  if ($uri -notmatch '[?&]sslmode=') { if ($uri.Contains('?')) { $uri += '&sslmode=require' } else { $uri += '?sslmode=require' } }
  $envPath = Join-Path $PSScriptRoot '../.env'
  $content = [IO.File]::ReadAllText($envPath)
  $backup = Join-Path $PSScriptRoot '../.env.before-supabase'
  if (!(Test-Path -LiteralPath $backup)) { [IO.File]::WriteAllText($backup,$content) }
  foreach ($key in @('DATABASE_URL','DIRECT_URL')) {
   $line = $key + '="' + $uri + '"'
   $pattern = '(?m)^' + $key + '=.*$'
   if ([regex]::IsMatch($content,$pattern)) { $content = [regex]::Replace($content,$pattern,[System.Text.RegularExpressions.MatchEvaluator]{param($m) $line}) } else { $content += "`n" + $line + "`n" }
  }
  [IO.File]::WriteAllText($envPath,$content)
  $password.Clear()
  $connection.Clear()
  [System.Windows.Forms.MessageBox]::Show('Saved. Return to the chat and say: saved. StudioFlow has not been restarted yet.','StudioFlow') | Out-Null
  $form.Close()
 } catch {
  [System.Windows.Forms.MessageBox]::Show('Could not save. Check that you copied the full Session pooler URI and entered your password.','Check connection details') | Out-Null
 }
})
$form.Controls.AddRange(@($label,$connection,$label2,$password,$note,$save))
$form.AcceptButton = $save
$form.TopMost = $true
[void]$form.ShowDialog()
