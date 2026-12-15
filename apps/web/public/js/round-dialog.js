// 변경 대상을 열 때 고정한다. 확인 중 팀원이 라운드를 바꿔도 다른 대상에 적용하지 않는다.
const $ = (selector) => document.querySelector(selector);
const dialog = $("#round-dialog");
const input = $("#round-input");
const confirm = $("#round-confirm");
const cancel = $("#round-cancel");
const error = $("#round-error");
const actions = {
  create: ["새 라운드 시작", "만들고 시작하기"],
  activate: ["현재 라운드를 바꿀까요?", "현재로 설정"],
  rename: ["라운드 이름 변경", "이름 변경"],
  delete: ["라운드를 삭제할까요?", "영구 삭제"],
};

function describe(mode, { round, count }, active) {
  if (mode === "delete") return `‘${round}’의 아이디어 ${count}개와 댓글, 반응이 모두 삭제돼요. 이 작업은 되돌릴 수 없어요.`;
  if (mode === "rename") return "아이디어와 댓글은 그대로 두고 팀 전체에 표시되는 이름을 바꿔요.";
  const destination = mode === "create" ? "새 라운드" : `‘${round}’`;
  const previous = active.count === 0
    ? `‘${active.round}’는 아이디어가 없어 목록에서 사라져요.`
    : `‘${active.round}’의 아이디어는 그대로 보관돼요.`;
  return `팀 전체가 ${destination}에서 아이디어를 모으게 돼요. ${previous}`;
}

cancel.onclick = () => dialog.close();
dialog.oncancel = (event) => { if (cancel.disabled) event.preventDefault(); };
input.oninput = () => { error.hidden = true; input.removeAttribute("aria-invalid"); };

export function showRoundDialog(mode, target, active, save, onSuccess) {
  const editing = mode === "create" || mode === "rename";
  const [title, label] = actions[mode];
  $("#round-title").textContent = title;
  $("#round-description").textContent = describe(mode, target, active);
  $("#round-field").hidden = !editing;
  input.disabled = !editing;
  input.value = mode === "rename" ? target.round : "";
  input.placeholder = "예) 12월 아이디어 회의";
  input.removeAttribute("aria-invalid");
  confirm.textContent = label;
  confirm.classList.toggle("destructive", mode === "delete");
  error.hidden = true;
  dialog.showModal();
  if (editing) input.select();
  else cancel.focus();

  $("#round-form").onsubmit = async (event) => {
    event.preventDefault();
    if (confirm.disabled) return;
    const name = editing ? input.value.trim() : target.round;
    error.hidden = true;
    confirm.disabled = cancel.disabled = input.readOnly = true;
    confirm.textContent = "저장 중…";
    try {
      if (!name) throw new Error("라운드 이름을 입력해 주세요.");
      await save(name);
    } catch (e) {
      error.textContent = e instanceof TypeError || e.status >= 500
        ? "연결을 확인하고 다시 시도해 주세요." : e.message;
      error.hidden = false;
      if (editing) { input.setAttribute("aria-invalid", "true"); input.focus(); }
      return;
    } finally {
      confirm.disabled = cancel.disabled = input.readOnly = false;
      confirm.textContent = label;
    }
    dialog.close();
    await onSuccess(name);
  };
}
