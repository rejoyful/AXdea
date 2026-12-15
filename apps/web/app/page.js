"use client";
import { useEffect } from "react";

// 기존 바닐라 앱의 마크업을 그대로 렌더하고, 마운트 후 /js/app.js(모듈)를 로드해 앱을 구동한다.
const MARKUP = `
  <header class="topbar">
    <div class="brand"><img src="/icon.svg" width="32" height="32" alt=""/>AXdea</div>
    <div class="marquee" id="marquee" hidden>
      <button class="mq-board" id="mq-board" aria-haspopup="dialog" title="라운드 목록 열기">
        <span class="mq-status"><i></i><span id="mq-label">현재</span></span>
        <strong id="mq-track"></strong>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button class="mq-return" id="mq-return" hidden>현재 라운드로</button>
    </div>
    <nav class="actions" aria-label="라운드 및 개인 설정">
      <button class="navbtn" id="archive-btn" aria-label="라운드 목록" title="라운드 목록 및 현재 라운드 설정" hidden><span class="nb-ico"></span><span class="nb-label">라운드</span></button>
      <button class="navbtn" id="new-round-btn" aria-label="새 라운드" title="새 라운드 시작" hidden><span class="nb-ico"></span><span class="nb-label">새 라운드</span></button>
      <button class="navbtn" id="theme-btn" aria-label="테마 전환" title="테마 전환"><span class="nb-ico"></span></button>
      <button class="me" id="me-chip" title="입장 정보 변경"></button>
    </nav>
  </header>

  <main class="stage" id="stage" aria-label="아이디어 캔버스">
    <div class="panels" id="panels"></div>
    <div class="empty-hint" id="empty-hint" hidden>
      <img src="/icon.svg" alt="" width="56" height="56"/>
      <h2>첫 아이디어를 기다리고 있어요</h2>
      <p>아래 ‘아이디어 쓰기’로 시작해 보세요.</p>
    </div>
    <div class="cats" id="cats" aria-hidden="true"></div>
  </main>

  <nav class="dock" aria-label="캔버스 도구">
    <button class="navbtn" id="list-btn" title="아이디어 목록"><span class="nb-ico"></span>목록 <span id="idea-total"></span></button>
    <button class="navbtn" id="split-btn" title="라운드 나란히 비교"><span class="nb-ico"></span>비교</button>
    <button class="navbtn" id="motion-btn" title="움직임 멈추기" aria-label="움직임 멈추기"></button>
    <button class="fab" id="fab" hidden></button>
  </nav>

  <div class="modal-scrim" id="name-modal" hidden>
    <div class="modal name-card" role="dialog" aria-modal="true" aria-labelledby="welcome">
      <div class="welcome-art" aria-hidden="true">
        <div class="brand"><img src="/icon.svg" width="32" height="32" alt=""/>AXdea</div>
        <img class="playground" src="/playground.svg" alt=""/>
        <span>아이디어 놀이터</span>
      </div>
      <div class="welcome-form">
        <h2 id="welcome">반가워요!</h2>
        <p class="sub">팀에서 쓰는 이름과 입장 코드를 입력해 주세요.</p>
        <label class="field-label" for="name-input">이름</label>
        <input type="text" id="name-input" placeholder="내 이름" maxlength="20" autocomplete="name"/>
        <label class="field-label" for="code-input">입장 코드</label>
        <input type="password" id="code-input" placeholder="입장 코드" maxlength="40" autocomplete="off"/>
        <p role="alert" class="name-err" id="name-err" hidden></p>
        <button class="btn primary" id="name-save">입장하기</button>
        <p class="fineprint">작성자 이름은 본인과 관리자만 볼 수 있어요.</p>
      </div>
      <button class="modal-close" id="name-close" aria-label="닫기" hidden></button>
    </div>
  </div>

  <div class="modal-scrim" id="card-modal" hidden>
    <div class="modal idea-card" id="idea-card" aria-labelledby="card-head" role="dialog" aria-modal="true" tabindex="-1">
      <div class="card-head" id="card-head"></div>
      <div class="card-body" id="card-body"></div>
      <div class="card-social" id="card-social"></div>
      <div class="card-comments" id="card-comments"></div>
      <form class="comment-form" id="comment-form">
        <div class="sent-pick" id="comment-sent"></div>
        <div class="comment-row">
          <textarea id="comment-input" aria-label="댓글 내용" placeholder="첫 댓글을 남겨보세요" maxlength="300" rows="2" autocomplete="off"></textarea>
          <button class="btn primary" type="submit">등록</button>
        </div>
      </form>
      <div class="card-footer" id="card-footer"></div>
      <button class="modal-close" id="card-close" aria-label="닫기">✕</button>
    </div>
  </div>

  <div class="modal-scrim" id="compose-modal" hidden>
    <div class="modal compose-card" role="dialog" aria-modal="true" aria-label="아이디어 작성">
      <h2 id="compose-title">새 아이디어</h2>
      <label class="field-label" for="c-title">제목</label>
      <input type="text" id="c-title" placeholder="한 줄 제목" maxlength="60" autocomplete="off" aria-describedby="c-title-err c-title-count"/>
      <div class="field-meta"><span class="field-err" id="c-title-err" role="alert" hidden>제목을 한 줄로 적어 주세요.</span><span class="field-count" id="c-title-count">0/60</span></div>
      <label class="field-label" for="c-body">내용</label>
      <textarea id="c-body" placeholder="무엇을 해보고 싶나요? 어떤 불편을 풀고 싶나요?" maxlength="1000" rows="4" aria-describedby="c-body-count"></textarea>
      <div class="field-meta"><span></span><span class="field-count" id="c-body-count">0/1000</span></div>
      <label class="field-label">카테고리</label>
      <div class="chip-picker" id="c-category"></div>
      <label class="field-label">색상</label>
      <div class="color-picker" id="c-color"></div>
      <div class="compose-actions">
        <button class="btn" id="c-cancel">취소</button>
        <button class="btn primary" id="c-save">등록하기</button>
      </div>
    </div>
  </div>

  <div class="modal-scrim" id="list-modal" hidden>
    <div class="modal list-card" role="dialog" aria-modal="true" aria-label="아이디어 목록">
      <h2>아이디어 목록 <span class="list-count" id="list-count"></span></h2>
      <div class="list-sort" id="list-sort"></div>
      <div class="list-items" id="list-items"></div>
      <button class="modal-close" id="list-close" aria-label="닫기">✕</button>
    </div>
  </div>

  <div class="modal-scrim" id="promote-modal" hidden>
    <div class="modal promote-card" role="dialog" aria-modal="true" aria-label="다른 라운드로 복제">
      <h2>선정 · 라운드로 복제</h2>
      <p class="sub">이 아이디어를 <b>다른 라운드로 복제</b>합니다. 원본은 그대로 남고, 복제본은 반응(좋아요·커피·댓글·해보자·아쉬워)이 <b>초기화</b>되어 실행 피드백을 새로 받습니다.</p>
      <div class="promote-idea" id="promote-idea"></div>
      <label class="field-label">대상 라운드 선택</label>
      <div class="round-picker" id="promote-rounds"></div>
      <label class="field-label">또는 새 라운드 만들기</label>
      <input type="text" id="promote-new" placeholder="새 라운드 이름 (예: 카운잡 실행)" maxlength="255" autocomplete="off" />
      <div class="compose-actions">
        <button class="btn" id="promote-cancel">취소</button>
        <button class="btn primary" id="promote-apply">복제하기</button>
      </div>
      <button class="modal-close" id="promote-close" aria-label="닫기"></button>
    </div>
  </div>

  <div class="modal-scrim" id="archive-modal" hidden>
    <div class="modal archive-card" role="dialog" aria-modal="true" aria-labelledby="archive-title">
      <h2 id="archive-title">라운드 <span class="list-count" id="archive-count"></span></h2>
      <p class="sub">이름을 누르면 내 화면만 바뀌어요. ‘현재로 설정’은 팀 전체에 적용돼요.</p>
      <div id="archive-items" aria-live="polite"></div>
      <div class="archive-actions">
        <button class="btn" id="archive-new">새 라운드</button>
        <button class="btn primary" id="archive-done">닫기</button>
      </div>
      <button class="modal-close" id="archive-close" aria-label="닫기"></button>
    </div>
  </div>

  <dialog id="round-dialog" class="modal" aria-labelledby="round-title" aria-describedby="round-description">
    <form id="round-form">
      <h2 id="round-title"></h2>
      <p class="sub" id="round-description"></p>
      <div id="round-field">
        <label class="field-label" for="round-input">라운드 이름</label>
        <input type="text" id="round-input" maxlength="255" autocomplete="off" aria-describedby="round-error"/>
      </div>
      <p role="alert" class="name-err" id="round-error" hidden></p>
      <div class="compose-actions">
        <button class="btn" id="round-cancel" type="button">취소</button>
        <button class="btn primary" id="round-confirm" type="submit"></button>
      </div>
    </form>
  </dialog>

  <div class="modal-scrim" id="split-modal" hidden>
    <div class="modal split-card" role="dialog" aria-modal="true" aria-label="라운드 분할 비교">
      <h2>라운드 분할 비교</h2>
      <p class="sub">나란히 볼 라운드를 2~4개 선택하세요. 비교 중에는 읽기만 할 수 있어요.</p>
      <div class="chip-picker" id="split-cats"></div>
      <p class="fineprint" id="split-hint"></p>
      <div class="compose-actions">
        <button class="btn" id="split-off" hidden>단일 보기로</button>
        <button class="btn primary" id="split-apply">분할 비교</button>
      </div>
      <button class="modal-close" id="split-close" aria-label="닫기">✕</button>
    </div>
  </div>
`;

export default function Page() {
  useEffect(() => {
    if (document.getElementById("__axdea_app")) return;
    const s = document.createElement("script");
    s.type = "module";
    s.src = "/js/app.js";
    s.id = "__axdea_app";
    document.body.appendChild(s);
  }, []);
  return <div id="axdea-root" dangerouslySetInnerHTML={{ __html: MARKUP }} />;
}
