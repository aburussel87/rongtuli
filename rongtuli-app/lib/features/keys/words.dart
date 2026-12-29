typedef KeyFile = ({String name, String about});

const recoveryFile = (name: 'tulio-recovery-key.txt', about: 'Your Tulio recovery key. It opens your digital originals on a new device.');
KeyFile artworkFile(String title) => (name: 'tulio-artwork-key.txt', about: 'The Tulio key of “$title”. It opens the full-size original.');
