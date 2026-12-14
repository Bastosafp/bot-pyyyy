'use strict';

document.querySelectorAll('[data-character-switch]').forEach((switcher) => {
  const image = switcher.querySelector('[data-class-character]');
  const buttons = [...switcher.querySelectorAll('[data-character-gender]')];
  if (!image || !buttons.length) return;

  buttons.forEach((button) => button.addEventListener('click', () => {
    const gender = button.dataset.characterGender;
    image.src = gender === 'f' ? image.dataset.female : image.dataset.male;
    image.alt = gender === 'f' ? image.dataset.femaleAlt : image.dataset.maleAlt;
    buttons.forEach((option) => option.setAttribute('aria-pressed', String(option === button)));
  }));
});
