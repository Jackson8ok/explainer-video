Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice('Microsoft Huihui Desktop')
$s.Rate = 1
$s.SetOutputToWaveFile('D:/qoderworkcn/workspace/mwinlbazsufptrdd/explainer-video/public/audio/scene_s1.wav')
$s.Speak('上期说到,ASIL 分 A 到 D 四级。那这个等级到底怎么评出来?靠的是一套叫 HARA 的方法。')
$s.SetOutputToWaveFile('D:/qoderworkcn/workspace/mwinlbazsufptrdd/explainer-video/public/audio/scene_s2.wav')
$s.Speak('它只问三个问题:后果有多严重,叫严重度;场景出现得有多频繁,叫暴露概率;驾驶员能不能救回来,叫可控性。')
$s.SetOutputToWaveFile('D:/qoderworkcn/workspace/mwinlbazsufptrdd/explainer-video/public/audio/scene_s3.wav')
$s.Speak('三个维度各自打分,再查一张表,就能定出 ASIL 等级。分数越高,要求越严,D 级一点都不能含糊。')
$s.SetOutputToWaveFile('D:/qoderworkcn/workspace/mwinlbazsufptrdd/explainer-video/public/audio/scene_s4.wav')
$s.Speak('一句话:等级越高,冗余和验证就得越狠;守住这条底线,才叫功能安全。')
$s.Dispose()
Write-Output 'tts-done'