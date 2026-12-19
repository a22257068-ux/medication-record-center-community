from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/'src'
template=(src/'index.template.html').read_text(encoding='utf8')
for token, name in [('/*__STYLE__*/','style.css'),('/*__CORE__*/','core.js'),('/*__UI__*/','ui.js')]:
    content=(src/name).read_text(encoding='utf8')
    if name.endswith('.js') and '</script' in content.lower():
        raise ValueError('script end tag in source')
    if token not in template: raise ValueError(token)
    template=template.replace(token,content)
(root/'index.html').write_text(template,encoding='utf8')
