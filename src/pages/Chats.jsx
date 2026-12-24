import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, mediaUrl, shrinkImage, uploadMedia } from '../api';
import { chatColors, wallpaperClass, wallpapers } from '../chatStyle';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { Sticker, stickerIds, stickerLabel } from '../components/Sticker';
import { Stories } from '../components/Stories';
import { useNotices } from '../components/Notices';
import { useAuth } from '../context/AuthContext';
import { knownName } from '../names';
import { playSend } from '../sounds';

function linePreview(item) {
  if (item.viewOnce) return 'View once photo';
  if (item.kind === 'image') return 'Photo';
  if (item.kind === 'video') return 'Video';
  if (item.kind === 'sticker') return stickerLabel(item.media);
  return item.text || item.lastText || '';
}

function shownName(person, user) {
  return knownName(user, person) || 'Friend';
}

function dayLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function sameDay(left, right) {
  const a = new Date(left);
  const b = new Date(right);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function clock(value, timeOnly = false) {
  if (!value) return '';
  const date = new Date(value);
  const now = new Date();
  const today = date.toDateString() === now.toDateString();
  if (today || timeOnly) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function Chats() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user, rememberNicknames } = useAuth();
  const { lastDirect, lastRead, lastRemoved, clearUnreadChats, armCall, setTyping, typing, presenceOf } = useNotices();
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [person, setPerson] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [stickersOpen, setStickersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const [aliasDraft, setAliasDraft] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [onceView, setOnceView] = useState(null);
  const [actionsFor, setActionsFor] = useState('');
  const [replying, setReplying] = useState(null);
  const [forwarding, setForwarding] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sharedMedia, setSharedMedia] = useState([]);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [isFriend, setIsFriend] = useState(true);
  const [previewMedia, setPreviewMedia] = useState(null);
  const logRef = useRef(null);
  const typingTimer = useRef(null);
  const stickBottom = useRef(true);
  const hasMore = useRef(false);
  const loadingOlder = useRef(false);
  const keepHeight = useRef(0);
  const oldestId = useRef('');
  const swipe = useRef(null);

  async function loadList() {
    const data = await api('/api/chats', { token });
    setChats(data.chats);
  }

  useEffect(() => {
    setMenuOpen(false);
    setNaming(false);
    setActionsFor('');
    setReplying(null);
    setForwarding(null);
    setProfileOpen(false);
    setSharedMedia([]);
    setPreviewMedia(null);
    setOnceView(null);
    setIsFriend(true);
  }, [id]);

  useEffect(() => {
    if (!onceView) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setOnceView(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onceView]);

  useEffect(() => {
    clearUnreadChats();
    loadList().catch((err) => setError(err.message));
  }, [token]);

  useEffect(() => {
    if (!id) {
      setMessages([]);
      setPerson(null);
      return undefined;
    }
    let gone = false;
    api(`/api/chats/${id}/messages`, { token })
      .then((data) => {
        if (gone) return;
        stickBottom.current = true;
        hasMore.current = Boolean(data.hasMore);
        setPerson(data.chat.person);
        setMessages(data.messages);
        api(`/api/chats/${id}/read`, { method: 'POST', token }).catch(() => {});
      })
      .catch((err) => {
        if (!gone) setError(err.message);
      });
    return () => {
      gone = true;
    };
  }, [id, token]);

  useEffect(() => {
    if (!lastDirect) return;
    setChats((current) => {
      const next = current.map((chat) =>
        chat.id === lastDirect.chatId
          ? {
              ...chat,
              lastText: linePreview(lastDirect),
              lastAt: lastDirect.createdAt,
              lastMine: String(lastDirect.sender?.id) === String(user.id),
              lastRead: String(lastDirect.sender?.id) === String(user.id) ? false : chat.lastRead
            }
          : chat
      );
      next.sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
      return next;
    });
    if (lastDirect.chatId === id) {
      setMessages((current) => {
        const index = current.findIndex((item) => item.id === lastDirect.id);
        if (index === -1) return [...current, lastDirect];
        const next = current.slice();
        next[index] = lastDirect;
        return next;
      });
      if (String(lastDirect.sender?.id) !== String(user.id)) {
        api(`/api/chats/${id}/read`, { method: 'POST', token }).catch(() => {});
      }
    }
  }, [lastDirect, id, token, user.id]);

  useEffect(() => {
    if (!lastRead?.chatId) return;
    if (lastRead.lastRead) {
      setChats((current) => current.map((chat) => (chat.id === lastRead.chatId && chat.lastMine ? { ...chat, lastRead: true } : chat)));
    }
    if (lastRead.chatId !== id) return;
    const ids = new Set(lastRead.ids || []);
    setMessages((current) => current.map((item) => (ids.has(item.id) ? { ...item, read: true } : item)));
  }, [lastRead, id]);

  useEffect(() => {
    if (!lastRemoved?.messageId) return;
    setChats((current) => current.map((chat) => (
      chat.id === lastRemoved.chatId
        ? {
            ...chat,
            lastText: lastRemoved.lastText || '',
            lastAt: lastRemoved.lastAt,
            lastMine: lastRemoved.lastFrom === user.id,
            lastRead: Boolean(lastRemoved.lastRead)
          }
        : chat
    )));
    if (lastRemoved.chatId === id) {
      setMessages((current) => current.filter((item) => item.id !== lastRemoved.messageId));
    }
  }, [lastRemoved, id]);

  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    if (stickBottom.current) log.scrollTop = log.scrollHeight;
    else if (keepHeight.current) {
      log.scrollTop = log.scrollHeight - keepHeight.current;
      keepHeight.current = 0;
    }
  }, [messages, id]);

  oldestId.current = messages[0]?.id || '';

  async function loadOlder() {
    if (!id || loadingOlder.current || !hasMore.current || !oldestId.current) return;
    loadingOlder.current = true;
    stickBottom.current = false;
    const log = logRef.current;
    keepHeight.current = log ? log.scrollHeight : 0;
    try {
      const data = await api(`/api/chats/${id}/messages?before=${oldestId.current}&limit=40`, { token });
      hasMore.current = Boolean(data.hasMore);
      setMessages((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...data.messages.filter((item) => !seen.has(item.id)), ...current];
      });
    } catch (err) {
      setError(err.message);
      keepHeight.current = 0;
    } finally {
      loadingOlder.current = false;
    }
  }

  function onLogScroll() {
    const log = logRef.current;
    if (!log) return;
    stickBottom.current = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    if (log.scrollTop < 48) loadOlder();
  }

  function remember(message) {
    playSend();
    setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
    setChats((current) =>
      current
        .map((chat) => (
          chat.id === id
            ? { ...chat, lastText: linePreview(message), lastAt: message.createdAt, lastMine: true, lastRead: false }
            : chat
        ))
        .sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt))
    );
  }

  async function send(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !id) return;
    setDraft('');
    setTyping(id, false);
    setError('');
    try {
      const data = await api(`/api/chats/${id}/messages`, { method: 'POST', token, body: { text, replyTo: replying?.id } });
      setReplying(null);
      remember(data.message);
    } catch (err) {
      setDraft(text);
      setError(err.message);
    }
  }

  async function sendSticker(sticker) {
    if (!id) return;
    setStickersOpen(false);
    setError('');
    try {
      const data = await api(`/api/chats/${id}/messages`, { method: 'POST', token, body: { kind: 'sticker', sticker, replyTo: replying?.id } });
      setReplying(null);
      remember(data.message);
    } catch (err) {
      setError(err.message);
    }
  }

  async function sendPrepared(file, viewOnce) {
    setError('');
    setPendingFile(null);
    try {
      const prepared = file.type.startsWith('image/') ? await shrinkImage(file) : file;
      const data = await uploadMedia(`/api/chats/${id}/media`, {
        file: prepared,
        token,
        fields: { ...(viewOnce ? { viewOnce: '1' } : {}), ...(replying?.id ? { replyTo: replying.id } : {}) }
      });
      remember(data.message);
      setReplying(null);
    } catch (err) {
      setError(err.message);
    }
  }

  function beginReply(message) {
    setReplying({ id: message.id, name: shownName(message.sender, user), text: quoteOf(message) });
    setActionsFor('');
  }

  function onTouchStart(event, message) {
    const touch = event.changedTouches?.[0];
    if (!touch) return;
    swipe.current = { x: touch.clientX, y: touch.clientY, message };
  }

  function onTouchEnd(event) {
    const start = swipe.current;
    swipe.current = null;
    const touch = event.changedTouches?.[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (dx < -56 && Math.abs(dx) > Math.abs(dy)) beginReply(start.message);
  }

  function onDoubleTap(message) {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    beginReply(message);
  }

  function quoteOf(message) {
    if (!message) return '';
    if (message.viewOnce) return 'View once photo';
    if (message.kind === 'image') return 'Photo';
    if (message.kind === 'video') return 'Video';
    if (message.kind === 'sticker') return stickerLabel(message.media);
    return message.text || '';
  }

  async function removeMessage(message) {
    setActionsFor('');
    if (!window.confirm('Delete this message?')) return;
    try {
      await api(`/api/chats/${id}/messages/${message.id}`, { method: 'DELETE', token });
      setMessages((current) => current.filter((item) => item.id !== message.id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function forwardTo(chatId) {
    if (!forwarding) return;
    try {
      const data = await api(`/api/chats/${chatId}/forward`, {
        method: 'POST',
        token,
        body: { messageId: forwarding.id, from: id }
      });
      if (chatId === id) remember(data.message);
      else playSend();
      setForwarding(null);
    } catch (err) {
      setError(err.message);
    }
  }

  function onPaste(event) {
    const items = Array.from(event.clipboardData?.items || []);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    const file = imageItem?.getAsFile() || Array.from(event.clipboardData?.files || []).find((item) => item.type.startsWith('image/'));
    if (!file || !id) return;
    event.preventDefault();
    setPendingFile(file);
  }

  function sendFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !id) return;
    if (file.type.startsWith('image/')) setPendingFile(file);
    else sendPrepared(file, false);
  }

  async function clearHistory() {
    setMenuOpen(false);
    if (!window.confirm('Clear every message in this chat?')) return;
    try {
      await api(`/api/chats/${id}/messages`, { method: 'DELETE', token });
      setMessages([]);
      setChats((current) => current.map((chat) => (chat.id === id ? { ...chat, lastText: '' } : chat)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function archiveChat() {
    const current = chats.find((chat) => chat.id === id);
    setMenuOpen(false);
    try {
      const data = await api(`/api/chats/${id}`, { method: 'PATCH', token, body: { archived: !current?.archived } });
      setChats((list) => list.map((chat) => (chat.id === id ? data.chat : chat)));
      navigate('/chats');
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveAlias(event) {
    event.preventDefault();
    try {
      const data = await api(`/api/chats/${id}`, { method: 'PATCH', token, body: { alias: aliasDraft } });
      setPerson(data.chat.person);
      setChats((list) => list.map((chat) => (
        chat.person?.id === data.chat.person?.id
          ? { ...chat, person: { ...chat.person, ...data.chat.person } }
          : chat
      )));
      if (data.nicknames) rememberNicknames(data.nicknames);
      setNaming(false);
      setMenuOpen(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteChat() {
    setMenuOpen(false);
    if (!window.confirm('Delete this chat?')) return;
    try {
      await api(`/api/chats/${id}`, { method: 'DELETE', token });
      setChats((current) => current.filter((chat) => chat.id !== id));
      navigate('/chats');
    } catch (err) {
      setError(err.message);
    }
  }

  async function openOnce(message) {
    if (message.opened) return;
    setError('');
    try {
      const data = await api(`/api/chats/${id}/messages/${message.id}/open`, { method: 'POST', token });
      setOnceView(data.message);
      if (message.sender?.id !== user.id) {
        setMessages((current) => current.map((item) => (item.id === message.id ? { ...item, opened: true, media: '' } : item)));
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function startCall() {
    if (!id) return;
    setError('');
    try {
      const data = await api(`/api/chats/${id}/call`, { method: 'POST', token });
      armCall({ id: data.ring.id, name: person?.name || 'Friend' });
      setProfileOpen(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function openProfile() {
    if (!person || !id) return;
    setProfileOpen(true);
    setError('');
    setMediaBusy(true);
    try {
      const [mediaData, friendsData] = await Promise.all([
        api(`/api/chats/${id}/media`, { token }),
        api('/api/friends', { token })
      ]);
      setSharedMedia(mediaData.items || []);
      setIsFriend((friendsData.friends || []).some((item) => item.id === person.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setMediaBusy(false);
    }
  }

  async function unfollowFromChat() {
    if (!person) return;
    const label = shownName(person, user);
    if (!window.confirm(`Unfollow ${label}? You can add them again later.`)) return;
    setError('');
    try {
      await api(`/api/friends/${person.id}`, { method: 'DELETE', token });
      setIsFriend(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function blockFromChat() {
    if (!person) return;
    const label = shownName(person, user);
    if (!window.confirm(`Block ${label}? They will be removed from your friends.`)) return;
    setError('');
    try {
      await api(`/api/friends/${person.id}/block`, { method: 'POST', token });
      setProfileOpen(false);
      setIsFriend(false);
      navigate('/chats');
      await loadList();
    } catch (err) {
      setError(err.message);
    }
  }

  function onDraft(value) {
    setDraft(value);
    if (!id) return;
    setTyping(id, true);
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => setTyping(id, false), 1200);
  }

  useEffect(() => {
    return () => {
      if (id) setTyping(id, false);
    };
  }, [id, setTyping]);

  const wall = user.chatWallpaper || 'cream';
  const wallStyle = wall.startsWith('/uploads/') ? { backgroundImage: `url(${mediaUrl(wall)})` } : undefined;

  return (
    <div className={`inbox ${id ? 'open' : ''}`}>
      <aside className="inbox-list">
        <header className="inbox-head">
          <p className="eyebrow">Messages</p>
          <h1>{settingsOpen ? 'Settings' : archivedOpen ? 'Archived' : 'Chats'}</h1>
        </header>
        {settingsOpen ? (
          <ChatSettings />
        ) : (
          <>
        {!archivedOpen ? <Stories /> : null}
        {!archivedOpen && chats.some((chat) => chat.archived) ? (
          <button className="archive-entry" type="button" onClick={() => setArchivedOpen(true)}>
            <span>Archived</span>
            <em>{chats.filter((chat) => chat.archived).length}</em>
          </button>
        ) : null}
        {chats.filter((chat) => Boolean(chat.archived) === archivedOpen).length === 0 ? (
          <p className="hint inbox-empty">
            {archivedOpen ? 'No archived chats.' : <>No conversations yet. <Link to="/friends">Find a friend</Link> and message them.</>}
          </p>
        ) : (
          <ul>
            {chats.filter((chat) => Boolean(chat.archived) === archivedOpen).map((chat) => (
              <li key={chat.id}>
                <Link to={`/chats/${chat.id}`} className={chat.id === id ? 'chat-row on' : 'chat-row'}>
                  <Avatar
                    name={shownName(chat.person, user)}
                    color={chat.person.color}
                    avatar={chat.person.avatar}
                    status={presenceOf(chat.person.id, chat.person.online)}
                  />
                  <span>
                    <strong>{shownName(chat.person, user)}</strong>
                    <em>
                      <span className="preview">{typing[chat.id] ? 'typing' : chat.lastText || 'Say hello'}</span>
                      {chat.lastMine ? (
                        <span className={chat.lastRead ? 'ticks read' : 'ticks'} aria-label={chat.lastRead ? 'Seen' : 'Sent'}>
                          {chat.lastRead ? '✓✓' : '✓'}
                        </span>
                      ) : null}
                    </em>
                  </span>
                  <time>{clock(chat.lastAt)}</time>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="inbox-foot">
          {archivedOpen ? (
            <button type="button" onClick={() => setArchivedOpen(false)}>Back to chats</button>
          ) : null}
          <button type="button" onClick={() => { setSettingsOpen(true); setArchivedOpen(false); }}>
            Settings
          </button>
        </div>
          </>
        )}
        {settingsOpen ? (
          <div className="inbox-foot">
            <button type="button" onClick={() => setSettingsOpen(false)}>Back to chats</button>
          </div>
        ) : null}
      </aside>

      <section className="thread">
        {!id ? (
          <div className="thread-empty">
            <Icon name="chat" size={36} />
            <h2>Pick a conversation</h2>
            <p>Messages stay here, separate from a call. You can start a call from the chat.</p>
          </div>
        ) : (
          <>
            <header className="thread-bar">
              <Link to="/chats" className="ghost tiny back-link" aria-label="Back to chats">
                Chats
              </Link>
              {person ? (
                <button className="thread-person profile-open" type="button" onClick={openProfile}>
                  <Avatar
                    name={shownName(person, user)}
                    color={person.color}
                    avatar={person.avatar}
                    status={presenceOf(person.id, person.online)}
                  />
                  <div>
                    <strong>{shownName(person, user)}</strong>
                    {typing[id] ? <p>typing</p> : null}
                  </div>
                </button>
              ) : (
                <strong>Chat</strong>
              )}
              <button className="primary tiny" type="button" onClick={startCall}>
                <Icon name="camera" size={16} />
                Call
              </button>
              <div className="menu-wrap">
                <button className="ghost tiny" type="button" onClick={() => setMenuOpen((open) => !open)} aria-label="Chat options">
                  •••
                </button>
                {menuOpen ? (
                  <div className="chat-menu">
                    <button type="button" className="menu-danger" onClick={deleteChat}>Delete chat</button>
                    <button type="button" onClick={clearHistory}>Clear history</button>
                    <button type="button" onClick={archiveChat}>{chats.find((chat) => chat.id === id)?.archived ? 'Unarchive' : 'Archive'}</button>
                    <button
                      type="button"
                      onClick={() => {
                        setNaming(true);
                        setAliasDraft(person?.alias || '');
                      }}
                    >
                      Edit contact name
                    </button>
                    {naming ? (
                      <form className="alias-form" onSubmit={saveAlias}>
                        <input
                          value={aliasDraft}
                          onChange={(event) => setAliasDraft(event.target.value)}
                          placeholder="Name only you see"
                          maxLength={40}
                          aria-label="Contact name"
                        />
                        <button type="submit">Save</button>
                      </form>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </header>
            <div
              className={`thread-log ${wallpaperClass(wall)}`}
              style={{ ...wallStyle, '--bubble': user.chatColor || '#b85a28' }}
              ref={logRef}
              onScroll={onLogScroll}
            >
              {messages.length === 0 ? <p className="hint">Send the first message.</p> : null}
              {messages.map((message, index) => (
                <Fragment key={message.id}>
                {index === 0 || !sameDay(messages[index - 1].createdAt, message.createdAt) ? (
                  <p className="day-chip">{dayLabel(message.createdAt)}</p>
                ) : null}
                <div
                  className={message.sender?.id === user.id ? 'dm mine' : 'dm'}
                  onTouchStart={(event) => onTouchStart(event, message)}
                  onTouchEnd={onTouchEnd}
                  onDoubleClick={() => onDoubleTap(message)}
                >
                  {message.forwarded ? <em className="forwarded">Forwarded</em> : null}
                  {message.reply?.text ? (
                    <span className="quote">
                      <strong>{message.reply.name}</strong>
                      <span>{message.reply.text}</span>
                    </span>
                  ) : null}
                  {message.viewOnce ? (
                    message.opened ? (
                      <div className="view-once-card opened">
                        <span className="once-badge" aria-hidden="true">1</span>
                        <span className="once-copy">
                          <strong>Photo</strong>
                          <span>Opened</span>
                        </span>
                      </div>
                    ) : (
                      <button type="button" className="view-once-card" onClick={() => openOnce(message)}>
                        <span className="once-badge" aria-hidden="true">1</span>
                        <span className="once-copy">
                          <strong>Photo</strong>
                          <span>{message.sender?.id === user.id ? 'View once · Tap to preview' : 'Tap to view once'}</span>
                        </span>
                      </button>
                    )
                  ) : null}
                  {message.kind === 'image' && message.media && !message.viewOnce ? <img src={mediaUrl(message.media)} alt="" /> : null}
                  {message.kind === 'video' ? <video src={mediaUrl(message.media)} controls playsInline /> : null}
                  {message.kind === 'sticker' ? <Sticker id={message.media} /> : null}
                  {message.kind === 'text' || !message.kind ? message.text : null}
                  <time>
                    {clock(message.createdAt, true)}
                    {message.sender?.id === user.id ? (
                      <span className={message.read ? 'ticks read' : 'ticks'} aria-label={message.read ? 'Seen' : 'Sent'}>
                        {message.read ? '✓✓' : '✓'}
                      </span>
                    ) : null}
                  </time>
                  <button type="button" className="dm-more" aria-label="Message actions" onClick={() => setActionsFor((current) => (current === message.id ? '' : message.id))}>
                    •••
                  </button>
                  {actionsFor === message.id ? (
                    <div className="dm-actions">
                      <button type="button" onClick={() => beginReply(message)}>Reply</button>
                      {message.viewOnce ? null : <button type="button" onClick={() => { setForwarding(message); setActionsFor(''); }}>Forward</button>}
                      <button type="button" onClick={() => removeMessage(message)}>Delete</button>
                    </div>
                  ) : null}
                </div>
                </Fragment>
              ))}
            </div>
            {stickersOpen ? (
              <div className="sticker-tray">
                <div className="sticker-row">
                  {stickerIds.map((sticker) => (
                    <button key={sticker} type="button" onClick={() => sendSticker(sticker)} aria-label={stickerLabel(sticker)}>
                      <Sticker id={sticker} />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {replying ? (
              <div className="reply-bar">
                <span>
                  <strong>Reply to {replying.name}</strong>
                  <em>{replying.text}</em>
                </span>
                <button type="button" onClick={() => setReplying(null)} aria-label="Cancel reply">×</button>
              </div>
            ) : null}
            <form className="composer thread-compose" onSubmit={send} onPaste={onPaste} autoComplete="off">
              <label className="icon-button ghost tiny" aria-label="Add a photo or video">
                <Icon name="plus" size={18} />
                <input type="file" accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/quicktime" onChange={sendFile} />
              </label>
              <button className="ghost tiny" type="button" onClick={() => setStickersOpen((open) => !open)} aria-label="Stickers">
                <Sticker id="s02" small />
              </button>
              <input
                type="text"
                name="hearth_dm"
                inputMode="text"
                autoComplete="off"
                data-form-type="other"
                data-1p-ignore="true"
                data-lpignore="true"
                value={draft}
                onChange={(event) => onDraft(event.target.value)}
                placeholder="Message"
                maxLength={500}
                aria-label="Message"
                enterKeyHint="send"
              />
              <button className="primary" type="submit">
                Send
              </button>
            </form>
          </>
        )}
        {profileOpen && person ? (
          <div className="story-pop" role="dialog" aria-label="Contact profile" onClick={() => setProfileOpen(false)}>
            <div className="story-sheet contact-card" onClick={(event) => event.stopPropagation()}>
              <div className="contact-hero">
                <Avatar
                  name={shownName(person, user)}
                  color={person.color}
                  avatar={person.avatar}
                  size="lg"
                  status={presenceOf(person.id, person.online)}
                />
                <div>
                  <h2>{shownName(person, user)}</h2>
                  <p className="hint">{presenceOf(person.id, person.online) === 'online' ? 'Online' : 'Offline'}</p>
                </div>
              </div>
              <div className="contact-actions">
                <button className="primary" type="button" onClick={startCall}>
                  <Icon name="camera" size={16} />
                  Call
                </button>
                {isFriend ? (
                  <button className="ghost" type="button" onClick={unfollowFromChat}>
                    Unfollow
                  </button>
                ) : (
                  <p className="hint">Not following</p>
                )}
                <button className="danger" type="button" onClick={blockFromChat}>
                  Block
                </button>
              </div>
              <div className="contact-media">
                <h3>Photos &amp; videos</h3>
                {mediaBusy ? <p className="hint">Loading…</p> : null}
                {!mediaBusy && sharedMedia.length === 0 ? <p className="hint">No photos or videos yet.</p> : null}
                <div className="contact-grid">
                  {sharedMedia.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="contact-thumb"
                      onClick={() => setPreviewMedia(item)}
                      aria-label={item.kind === 'video' ? 'Open video' : 'Open photo'}
                    >
                      {item.kind === 'video' ? (
                        <video src={mediaUrl(item.media)} muted playsInline preload="metadata" />
                      ) : (
                        <img src={mediaUrl(item.media)} alt="" />
                      )}
                      {item.kind === 'video' ? <span className="contact-play">Video</span> : null}
                    </button>
                  ))}
                </div>
              </div>
              <button className="ghost" type="button" onClick={() => setProfileOpen(false)}>
                Close
              </button>
            </div>
          </div>
        ) : null}
        {previewMedia ? (
          <div className="story-pop" role="dialog" aria-label="Shared media" onClick={() => setPreviewMedia(null)}>
            <div className="story-sheet contact-preview" onClick={(event) => event.stopPropagation()}>
              {previewMedia.kind === 'video' ? (
                <video src={mediaUrl(previewMedia.media)} controls playsInline autoPlay />
              ) : (
                <img src={mediaUrl(previewMedia.media)} alt="" />
              )}
              <button className="primary" type="button" onClick={() => setPreviewMedia(null)}>
                Close
              </button>
            </div>
          </div>
        ) : null}
        {forwarding ? (
          <div className="story-pop" role="dialog" aria-label="Forward message">
            <div className="story-sheet">
              <h2>Forward</h2>
              <p className="hint">{quoteOf(forwarding)}</p>
              <div className="forward-list">
                {chats.length === 0 ? <p className="hint">No chats yet.</p> : null}
                {chats.map((chat) => (
                  <button key={chat.id} type="button" onClick={() => forwardTo(chat.id)}>
                    {shownName(chat.person, user)}
                  </button>
                ))}
              </div>
              <button className="ghost" type="button" onClick={() => setForwarding(null)}>Cancel</button>
            </div>
          </div>
        ) : null}
        {pendingFile ? (
          <div className="story-pop" role="dialog" aria-label="Send photo">
            <div className="story-sheet">
              <h2>Send photo</h2>
              <button className="primary" type="button" onClick={() => sendPrepared(pendingFile, false)}>Send</button>
              <button className="ghost" type="button" onClick={() => sendPrepared(pendingFile, true)}>View once</button>
              <button className="ghost" type="button" onClick={() => setPendingFile(null)}>Cancel</button>
            </div>
          </div>
        ) : null}
        {onceView?.media ? (
          <div className="once-viewer" role="dialog" aria-label="View once photo" onClick={() => setOnceView(null)}>
            <div className="once-viewer-top" onClick={(event) => event.stopPropagation()}>
              <span className="once-viewer-title">
                <span className="once-badge" aria-hidden="true">1</span>
                View once photo
              </span>
              <button className="once-viewer-close" type="button" onClick={() => setOnceView(null)} aria-label="Close">
                ×
              </button>
            </div>
            <img
              src={mediaUrl(onceView.media)}
              alt=""
              draggable={false}
              onClick={(event) => event.stopPropagation()}
              onContextMenu={(event) => event.preventDefault()}
            />
            <p className="once-viewer-hint">Tap anywhere or close to dismiss. This photo disappears after viewing.</p>
          </div>
        ) : null}
        {error ? <p className="form-error thread-error">{error}</p> : null}
      </section>
    </div>
  );
}

function ChatSettings() {
  const { user, token, updateStyle } = useAuth();
  const [error, setError] = useState('');

  const photo = user.chatWallpaper?.startsWith('/uploads/') ? mediaUrl(user.chatWallpaper) : '';

  return (
    <div className="side-settings">
      <section className="set-card">
        <h2>Theme</h2>
        <p>Bright or dark applies to the whole app.</p>
        <div className="theme-switch" role="group" aria-label="Theme">
          <button className={user.theme !== 'dark' ? 'on' : ''} type="button" onClick={() => updateStyle({ theme: 'bright' }).catch((err) => setError(err.message))}>
            <span className="theme-preview bright" />
            Bright
          </button>
          <button className={user.theme === 'dark' ? 'on' : ''} type="button" onClick={() => updateStyle({ theme: 'dark' }).catch((err) => setError(err.message))}>
            <span className="theme-preview dark" />
            Dark
          </button>
        </div>
      </section>
      <section className="set-card">
        <h2>Chat colour</h2>
        <p>Used for the messages you send.</p>
        <div className="swatches">
          {chatColors.map((item) => (
            <button
              key={item.id}
              type="button"
              className={user.chatColor === item.id ? 'swatch on' : 'swatch'}
              onClick={() => updateStyle({ chatColor: item.id }).catch((err) => setError(err.message))}
            >
              <span style={{ background: item.id }} />
              {item.label}
            </button>
          ))}
        </div>
      </section>
      <section className="set-card">
        <h2>Wallpaper</h2>
        <p>The background behind a conversation.</p>
        <div className="wall-choices">
          {wallpapers.map((item) => (
            <button
              key={item.id}
              type="button"
              className={user.chatWallpaper === item.id ? `wall-choice on wall-${item.id}` : `wall-choice wall-${item.id}`}
              onClick={() => updateStyle({ chatWallpaper: item.id }).catch((err) => setError(err.message))}
            >
              <i />
              {item.label}
            </button>
          ))}
        </div>
        <label className={photo ? 'set-upload on' : 'set-upload'}>
          <span>{photo ? 'Your photo is the wallpaper' : 'Set a photo as wallpaper'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              setError('');
              try {
                const data = await uploadMedia('/api/auth/wallpaper', { file, token });
                await updateStyle({ chatWallpaper: data.user.chatWallpaper });
              } catch (err) {
                setError(err.message);
              }
            }}
          />
        </label>
      </section>
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
