param(
    [Parameter(Mandatory)][ValidateRange(1,5)][int]$Recommended,
    [Parameter(Mandatory)][string]$Reason,
    [Parameter(Mandatory)][string]$ArticleTitle,
    [switch]$NoLibrary
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName PresentationFramework
if (![Environment]::UserInteractive -or [Diagnostics.Process]::GetCurrentProcess().SessionId -eq 0) {
    throw 'No interactive Windows desktop'
}

$styles = @(
    @('black-gold', '玄黑鎏金', '黑底、暖金细线，重点醒目', '择校判断、避坑提醒、阶段复盘', '#171719','#45403C','#C7A45C'),
    @('jade-landscape', '青黛山水', '青绿与黛蓝，层次分明', '科研入门、学习路线、长期规划', '#194958','#48958D','#E9D497'),
    @('violet-flow', '紫雾流金', '雾紫渐变，浅金点缀', '选择焦虑、心态转变、趋势观察', '#523E6C','#B6A4D0','#F7D99A'),
    @('pearl-satin', '月白绸光', '珍珠白底，步骤清晰', '申请材料清单、简历教程、方案对比', '#D1D7DF','#F9F8F3','#B28C4E'),
    @('ink-editorial', '水墨丹青', '暖色纸面，水墨留白', '个人经历、成长故事、观点长文', '#363A38','#E2D8C6','#AA7244')
)

$window = [Windows.Markup.XamlReader]::Parse(@'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
 Title="公众号文章一站式生图写入草稿箱 · 选择风格" WindowStartupLocation="CenterScreen"
 Width="760" SizeToContent="Height" ResizeMode="CanMinimize" Background="#F7F8F7"
 Foreground="#1A2C2B" FontFamily="Microsoft YaHei UI" FontSize="14" UseLayoutRounding="True">
 <Window.Resources>
  <Style TargetType="Button">
   <Setter Property="Cursor" Value="Hand"/>
   <Setter Property="Background" Value="White"/>
   <Setter Property="BorderBrush" Value="#DCE3E0"/>
   <Setter Property="Template">
    <Setter.Value><ControlTemplate TargetType="Button">
     <Border Name="Frame" CornerRadius="9" Background="{TemplateBinding Background}"
      BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="1" Padding="{TemplateBinding Padding}">
      <ContentPresenter VerticalAlignment="Center" HorizontalAlignment="Stretch"/>
     </Border>
     <ControlTemplate.Triggers>
      <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="Frame" Property="BorderBrush" Value="#168275"/></Trigger>
      <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Frame" Property="BorderBrush" Value="#168275"/></Trigger>
      <Trigger Property="IsPressed" Value="True"><Setter TargetName="Frame" Property="Opacity" Value="0.7"/></Trigger>
     </ControlTemplate.Triggers>
    </ControlTemplate></Setter.Value>
   </Setter>
  </Style>
 </Window.Resources>
 <ScrollViewer VerticalScrollBarVisibility="Auto">
  <StackPanel Margin="26,22,26,20">
   <TextBlock Name="Article" TextTrimming="CharacterEllipsis" Foreground="#62736F" FontSize="13"/>
   <TextBlock Text="为这篇文章选择风格" FontWeight="Bold" FontSize="25" Margin="0,5,0,10"/>
   <TextBlock Name="Why" Foreground="#116D60" TextWrapping="Wrap" Margin="0,0,0,18"/>
   <CheckBox Name="Library" FontWeight="SemiBold" Cursor="Hand" VerticalContentAlignment="Center"
     Content="使用内置 GPT-Image-2 风格库" Foreground="#1A2C2B" Padding="5,0,0,0"/>
   <TextBlock Name="Mode" Foreground="#556965" FontSize="13" Margin="21,4,0,15" TextWrapping="Wrap"/>
   <TextBlock Text="点击下方任一行，按当前设置开始配图" Foreground="#62736F" FontSize="13" Margin="0,0,0,8"/>
   <StackPanel Name="Choices"/>
   <DockPanel Margin="0,12,0,0">
    <Button Name="Auto" DockPanel.Dock="Right" Background="#155B51" BorderBrush="#155B51"
      Foreground="White" Padding="18,10" Content="立即使用推荐风格"/>
    <TextBlock Name="Countdown" Foreground="#546663" VerticalAlignment="Center" TextWrapping="Wrap"/>
   </DockPanel>
  </StackPanel>
 </ScrollViewer>
</Window>
'@)
$window.MaxWidth = [Windows.SystemParameters]::WorkArea.Width
$window.MaxHeight = [Windows.SystemParameters]::WorkArea.Height
$recommendedName = $styles[$Recommended-1][1]
$window.FindName('Article').Text = $ArticleTitle
$window.FindName('Why').Text = "推荐「$recommendedName」  $Reason"
$library = $window.FindName('Library')
$mode = $window.FindName('Mode')
$library.IsChecked = !$NoLibrary
$showMode = {
    $mode.Text = if ($library.IsChecked) {
        '从 22 套模板中匹配构图。取消勾选后，直接用当前环境的生图工具。'
    } else {
        '直接调用当前运行环境（harness）的生图工具，不使用模板。五种风格仍可任选。'
    }
}
$library.Add_Checked($showMode)
$library.Add_Unchecked($showMode)
& $showMode
$choices = $window.FindName('Choices')
for ($i=0; $i -lt $styles.Count; $i++) {
    $id,$name,$detail,$topics,$dark,$light,$gold = $styles[$i]
    $number = $i+1
    $button = [Windows.Markup.XamlReader]::Parse(@"
<Button xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
 Margin="0,0,0,8" Padding="14,10" AutomationProperties.Name="$number 号 $name">
 <Grid>
  <Grid.ColumnDefinitions>
   <ColumnDefinition Width="80"/><ColumnDefinition Width="118"/><ColumnDefinition Width="*"/><ColumnDefinition Width="52"/>
  </Grid.ColumnDefinitions>
  <Grid Width="66" Height="46" HorizontalAlignment="Left" ClipToBounds="True">
   <Rectangle RadiusX="6" RadiusY="6" Fill="$light"/>
   <Path Fill="$dark" Data="M0,33 Q17,16 29,24 T66,13 L66,40 Q66,46 60,46 L6,46 Q0,46 0,40 Z"/>
   <Path Stroke="$gold" StrokeThickness="1.4" Data="M0,38 Q18,21 32,29 T66,18"/>
   <Ellipse Width="9" Height="9" Fill="$gold" VerticalAlignment="Top" HorizontalAlignment="Right" Margin="0,7,13,0"/>
  </Grid>
  <TextBlock Grid.Column="1" FontWeight="Bold" FontSize="16" VerticalAlignment="Center" Text="0$number  $name"/>
  <StackPanel Grid.Column="2" VerticalAlignment="Center">
   <TextBlock Text="$detail" TextWrapping="Wrap"/>
   <TextBlock Foreground="#556965" FontSize="13" Text="适合$topics" Margin="0,3,0,0" TextWrapping="Wrap"/>
  </StackPanel>
  <TextBlock Grid.Column="3" Name="Badge" Text="推荐" FontWeight="Bold" Foreground="#126D5D" HorizontalAlignment="Center" VerticalAlignment="Center" Visibility="Collapsed"/>
 </Grid>
</Button>
"@)
    if ($number -eq $Recommended) {
        $button.Background = '#E7F5EF'
        $button.BorderBrush = '#6BA998'
        $button.FindName('Badge').Visibility = 'Visible'
    }
    $button.Tag = $number
    $button.Add_Click({ $window.Tag = $this.Tag; $window.Close() })
    [void]$choices.Children.Add($button)
}

$window.Tag = $Recommended
$window.FindName('Auto').Add_Click({ $window.Close() })
$countdown = $window.FindName('Countdown')
$timer = [Windows.Threading.DispatcherTimer]::new()
$timer.Interval = [TimeSpan]::FromSeconds(1)
$watch = [Diagnostics.Stopwatch]::new()
$update = {
    $left = 60 - [int][Math]::Floor($watch.Elapsed.TotalSeconds)
    if ($left -le 0) { $window.Close(); return }
    $countdown.Text = "$left 秒后或关闭窗口，将自动使用「$recommendedName」"
}
$timer.Add_Tick($update)
$window.Add_ContentRendered({ $watch.Start(); $timer.Start() })
& $update
try { [void]$window.ShowDialog() } finally { $timer.Stop() }
[ordered]@{style_id=$styles[$window.Tag-1][0]; use_style_library=[bool]$library.IsChecked} | ConvertTo-Json -Compress
