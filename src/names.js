export function knownName(user, person) {
  if (!person) return '';
  const id = person.id || '';
  const nick = (user?.nicknames || []).find((item) => item.id === id);
  return nick?.name || person.alias || person.name || '';
}
