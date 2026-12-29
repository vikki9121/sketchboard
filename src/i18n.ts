/**
 * The interface in other languages. English text is the key, so call sites stay readable and
 * anything not translated simply shows in English. The Tamil has not been checked by a native reader.
 */
import { useUi } from './store/ui'

const TA: Record<string, string> = {
  // Tools and top bar
  Hand: 'கை', Select: 'தேர்வு', Rectangle: 'செவ்வகம்', Diamond: 'வைரம்', Ellipse: 'நீள்வட்டம்', Arrow: 'அம்பு',
  Line: 'கோடு', Draw: 'வரை', Text: 'உரை', 'Sticky note': 'ஒட்டுக் குறிப்பு', Frame: 'சட்டகம்', Eraser: 'அழிப்பான்',
  'Bucket fill': 'நிறம் நிரப்பு', 'Laser pointer': 'லேசர் சுட்டி', 'Insert image': 'படம் சேர்', 'Keep tool active': 'கருவியை வைத்திரு',
  'Open a file': 'கோப்பைத் திற', 'Main menu': 'முதன்மைப் பட்டி',

  // Menus
  Open: 'திற', 'Save to file': 'கோப்பில் சேமி', 'Export image': 'படமாக ஏற்றுமதி', 'Present frames': 'சட்டகங்களைக் காட்டு',
  'Command palette': 'கட்டளைப் பலகை', 'Find on canvas': 'பலகையில் தேடு', Edit: 'திருத்து', Undo: 'செயல்தவிர்', Redo: 'மீண்டும் செய்',
  'Select all': 'அனைத்தையும் தேர்', Duplicate: 'நகலெடு', Group: 'குழுவாக்கு', Ungroup: 'குழுவைப் பிரி', Delete: 'நீக்கு',
  View: 'காட்சி', 'Grid and snap': 'கட்டமும் ஒட்டுதலும்', Minimap: 'சிறு வரைபடம்', 'Draw to shape': 'வரைவதை வடிவமாக்கு',
  'Reset zoom': 'பெரிதாக்கத்தை மீட்டமை', 'Canvas background': 'பலகைப் பின்னணி', Theme: 'தோற்றம்', Light: 'ஒளி', Dark: 'இருள்',
  System: 'கணினி', 'Reset the canvas': 'பலகையை அழி', Language: 'மொழி', 'Import Mermaid diagram': 'Mermaid வரைபடம் இறக்குமதி',
  'Embed a web page': 'வலைப்பக்கத்தைப் பதி', 'More tools': 'மேலும் கருவிகள்', Default: 'இயல்பு', 'Warm grey': 'இளஞ்சாம்பல்', Blue: 'நீலம்', Green: 'பச்சை',
  Orange: 'ஆரஞ்சு', Pink: 'இளஞ்சிவப்பு', Purple: 'ஊதா', Red: 'சிவப்பு', None: 'இல்லை',

  // Properties
  Properties: 'பண்புகள்', Stroke: 'கோட்டு நிறம்', Background: 'பின்னணி', 'Fill colour': 'நிரப்பு நிறம்', 'Fill style': 'நிரப்பு வகை',
  Hatch: 'கோடுகள்', Cross: 'குறுக்கு', Solid: 'முழு', 'Stroke width': 'கோட்டுத் தடிமன்', Thin: 'மெல்லிய', Medium: 'நடுத்தர',
  Bold: 'தடித்த', Roughness: 'கரடுமுரடு', Clean: 'சீரான', Sketchy: 'கைவரைவு', Wild: 'அதிகம்', Corners: 'மூலைகள்', Sharp: 'கூர்',
  Round: 'வளைவு', Opacity: 'ஒளிபுகாமை', 'Layer order': 'அடுக்கு வரிசை', Actions: 'செயல்கள்', 'Send to back': 'கடைசிக்கு அனுப்பு',
  'Send backward': 'பின்னே நகர்த்து', 'Bring forward': 'முன்னே நகர்த்து', 'Bring to front': 'முதலுக்குக் கொண்டுவா',
  'Add to library': 'நூலகத்தில் சேர்', 'Add or edit link': 'இணைப்பைச் சேர் அல்லது திருத்து', 'Copy link to element': 'உறுப்பின் இணைப்பை நகலெடு',
  'Open link': 'இணைப்பைத் திற', 'Frame name': 'சட்டகப் பெயர்', 'Present from here': 'இங்கிருந்து காட்டு', 'Custom colour': 'விருப்ப நிறம்',

  // Dialogs and sidebar
  Close: 'மூடு', Cancel: 'ரத்து', Save: 'சேமி', Reset: 'அழி', Copy: 'நகலெடு', Import: 'இறக்குமதி', Export: 'ஏற்றுமதி',
  Embed: 'பதி', Link: 'இணைப்பு', 'Remove link': 'இணைப்பை நீக்கு', Format: 'வடிவம்', 'File name': 'கோப்புப் பெயர்', Scale: 'அளவு',
  'Dark mode': 'இருள் பயன்முறை', 'Include drawing data': 'வரைபடத் தரவைச் சேர்', 'Only the selection': 'தேர்ந்தவை மட்டும்',
  'One page per frame': 'ஒரு சட்டகத்திற்கு ஒரு பக்கம்', 'Nothing to export yet.': 'ஏற்றுமதி செய்ய இன்னும் ஒன்றும் இல்லை.',
  'Reset the canvas?': 'பலகையை அழிக்கவா?', Library: 'நூலகம்', Find: 'தேடு', 'Add selection': 'தேர்ந்ததைச் சேர்',
  'Find text': 'உரையைத் தேடு', 'Nothing found.': 'எதுவும் கிடைக்கவில்லை.',
  'Searches text, labels and frame names.': 'உரை, பெயர்ச்சீட்டு, சட்டகப் பெயர்களில் தேடும்.',
  'Keep shapes you reuse here. Select them on the board, then choose Add selection.':
    'மீண்டும் பயன்படுத்தும் வடிவங்களை இங்கே வைக்கலாம். பலகையில் தேர்ந்து, “தேர்ந்ததைச் சேர்” அழுத்தவும்.',
  'What do you want to do?': 'என்ன செய்ய வேண்டும்?', 'Search commands': 'கட்டளைகளைத் தேடு', 'No command matches that.': 'பொருந்தும் கட்டளை இல்லை.',
  'Many sites refuse to be shown inside another page, and stay blank.': 'பல தளங்கள் இன்னொரு பக்கத்திற்குள் காட்டப்பட மறுக்கும்; வெற்றாகவே இருக்கும்.',

  // Welcome
  'Your drawings are kept in this browser only.': 'உங்கள் வரைபடங்கள் இந்த உலாவியில் மட்டுமே சேமிக்கப்படும்.',
  'Pick a shape, then drag to draw it.': 'ஒரு வடிவத்தைத் தேர்ந்து, இழுத்து வரையுங்கள்.',

  // Command names that are built from two parts
  Tool: 'கருவி', Flowchart: 'பாய்வு வரைபடம்',
}

export function t(text: string): string {
  if (useUi.getState().language !== 'ta') return text
  const whole = TA[text]
  if (whole) return whole
  // "Tool: Hand" and the like
  const [head, ...rest] = text.split(': ')
  const tail = rest.join(': ')
  return rest.length && TA[head] ? `${TA[head]}: ${TA[tail] ?? tail}` : text
}
