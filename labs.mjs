export const completedCount = values => values.filter(Boolean).length;
export const validPalette = value => ['green','blue','earth'].includes(value);
export function initLabs(doc) {
  for (const list of doc.querySelectorAll('[data-checklist]')) {
    const boxes = [...list.querySelectorAll('input[type="checkbox"]')];
    const update = () => {
      const completed = completedCount(boxes.map(box => box.checked));
      list.querySelector('progress').value = completed;
      list.querySelector('output').textContent = completed + ' / ' + boxes.length;
    };
    list.addEventListener('change', update);
    update();
  }
  for (const button of doc.querySelectorAll('[data-palette]')) {
    button.addEventListener('click', () => {
      const group = button.closest('.lab-card');
      const value = button.dataset.palette;
      if (!validPalette(value)) return;
      group.querySelector('.lab-preview').dataset.preview = value;
      for (const sibling of group.querySelectorAll('[data-palette]')) sibling.setAttribute('aria-pressed', String(sibling === button));
    });
  }
}
if (typeof document !== 'undefined') initLabs(document);
