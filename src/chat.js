// Ô chat + khung lịch sử tin nhắn.
// Hiện chỉ chạy trên máy người chơi. Khi có multiplayer: gửi tin trong onSend,
// và gọi addMessage(...) + avatar.say(...) khi nhận tin của người khác.

const $ = (id) => document.getElementById(id);
export const MAX_CHAT_LENGTH = 80;
const MAX_LOG = 6;

export function createChat({ onSend, onOpenChange }) {
  const form = $('chat-form');
  const field = $('chat-input');
  const log = $('chat-log');
  field.maxLength = MAX_CHAT_LENGTH;
  let open = false;

  function setOpen(value) {
    if (open === value) return;
    open = value;
    form.classList.toggle('hidden', !open);
    log.classList.toggle('active', open);
    if (open) {
      field.value = '';
      field.focus();
    } else {
      field.blur();
    }
    onOpenChange?.(open);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = field.value.replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_LENGTH);
    if (text) onSend(text);
    setOpen(false);
  });
  field.addEventListener('keydown', (e) => {
    // Enter đang giữ từ lúc mở chat sẽ lặp phím -> đừng gửi tin rỗng ngay
    if (e.key === 'Enter' && e.repeat) e.preventDefault();
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  });
  field.addEventListener('blur', () => setOpen(false));

  function addMessage(name, text) {
    const row = document.createElement('div');
    row.className = 'msg';
    const who = document.createElement('b');
    who.textContent = `${name}: `;
    row.append(who, text);
    log.append(row);
    while (log.children.length > MAX_LOG) log.firstElementChild.remove();
  }

  return {
    get isOpen() {
      return open;
    },
    open: () => setOpen(true),
    close: () => setOpen(false),
    addMessage,
  };
}
