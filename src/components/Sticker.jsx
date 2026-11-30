export const stickers = [
  { id: 's01', label: 'Hey' },
  { id: 's02', label: 'Thank you' },
  { id: 's03', label: 'Cool' },
  { id: 's04', label: 'Bored' },
  { id: 's05', label: 'Sleeping' },
  { id: 's06', label: 'Hahaha' },
  { id: 's07', label: 'Good job' },
  { id: 's08', label: 'No' },
  { id: 's09', label: 'Please' },
  { id: 's10', label: "You're awesome" },
  { id: 's11', label: 'Sad' },
  { id: 's12', label: 'Sorry' },
  { id: 's13', label: "I don't know" },
  { id: 's14', label: 'Music' },
  { id: 's15', label: 'Coffee time' },
  { id: 's16', label: 'Bye' },
  { id: 's17', label: 'Hi' },
  { id: 's18', label: 'Hi there' },
  { id: 's19', label: 'Love you' },
  { id: 's20', label: 'Angry' },
  { id: 's21', label: 'Stay cool' },
  { id: 's22', label: 'Yawn' },
  { id: 's23', label: 'Working' },
  { id: 's24', label: 'Huh' },
  { id: 's25', label: 'Take care' },
  { id: 's26', label: 'Hug me' },
  { id: 's27', label: 'Kiss' },
  { id: 's28', label: 'Kiss' },
  { id: 's29', label: 'Muah' },
  { id: 's30', label: "You're mine" },
  { id: 's31', label: 'Mine' },
  { id: 's32', label: 'Hug' },
  { id: 's33', label: 'Good night' },
  { id: 's34', label: 'My love' },
  { id: 's35', label: 'Peek' },
  { id: 's36', label: 'Hug' },
  { id: 's37', label: 'Rose' },
  { id: 's38', label: 'I love you' },
  { id: 's39', label: 'Hug' },
  { id: 's40', label: 'Love you' },
  { id: 's41', label: 'Love you' },
  { id: 's42', label: 'Hello' },
  { id: 's43', label: 'Thank you' },
  { id: 's44', label: 'Good night' },
  { id: 's45', label: 'Sleeping' },
  { id: 's46', label: 'Good morning' },
  { id: 's47', label: 'Hahaha' },
  { id: 's48', label: "I'm busy" },
  { id: 's49', label: 'Okay' },
  { id: 's50', label: 'Cool' },
  { id: 's51', label: 'Love you' },
  { id: 's52', label: 'Take care' },
  { id: 's53', label: 'Miss you' },
  { id: 's54', label: 'No' },
  { id: 's55', label: 'Yes' },
  { id: 's56', label: 'Bye bye' },
  { id: 's57', label: 'Please' }
];

export const stickerIds = stickers.map((item) => item.id);

export function stickerLabel(id) {
  return stickers.find((item) => item.id === id)?.label || 'Sticker';
}

export function Sticker({ id, small = false }) {
  if (!stickerIds.includes(id)) return null;
  return (
    <img
      className={small ? 'sticker sm' : 'sticker'}
      src={`/stickers/${id}.png`}
      alt={stickerLabel(id)}
    />
  );
}
