# Captures the full virtual screen (all monitors) to a PNG.
# Run synchronously by capture-approval-screenshot.js (UserPromptSubmit hook).
param(
  [Parameter(Mandatory = $true)][string]$OutFile,
  [int]$DelayMs = 0
)

try {
  if ($DelayMs -gt 0) { Start-Sleep -Milliseconds $DelayMs }

  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  Add-Type -Namespace Win32 -Name Dpi -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();'
  [void][Win32.Dpi]::SetProcessDPIAware()  # avoid cropped captures on scaled displays

  $bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($bounds.Left, $bounds.Top, 0, 0, $bmp.Size)
  $bmp.Save($OutFile, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
} catch {
  Add-Content -Path ($OutFile + '.error.txt') -Value $_.Exception.Message
}
