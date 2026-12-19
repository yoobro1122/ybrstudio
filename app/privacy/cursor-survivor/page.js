import { getSettings } from '@/lib/settings';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata() {
  const s = await getSettings();
  return pageMeta(s, {
    title: '커서 서바이벌 개인정보처리방침',
    description: '커서 서바이벌의 기기 저장 정보, 광고 정보 처리와 이용자의 선택권을 안내합니다.',
    path: '/privacy/cursor-survivor',
  });
}

const sections = [
  ['device', '기기에 저장되는 정보'],
  ['ads', '광고(Google AdMob)'],
  ['choices', '광고 선택권'],
  ['third-parties', '제3자 제공'],
  ['permissions', '권한'],
  ['children', '아동'],
  ['changes', '방침 변경'],
  ['contact', '문의'],
];

function PolicySection({ index, children }) {
  const [id, title] = sections[index];
  return <section id={id} className="privacy-section" aria-labelledby={`${id}-title`}><h2 id={`${id}-title`}>{index + 1}. {title}</h2>{children}</section>;
}

export default function CursorSurvivorPrivacyPage() {
  return (
    <article className="section wrap page-top privacy">
      <header className="privacy-header">
        <p className="kind">유브로스 · YOOBROS</p>
        <h1>커서 서바이벌 개인정보처리방침</h1>
        <p className="muted small">시행일: <time dateTime="2026-12-19">2026년 12월 19일</time></p>
        <p className="lead">유명훈(이하 “개발자”)은 커서 서바이벌(이하 “앱”) 이용자의 이름, 이메일, 전화번호를 수집하지 않습니다. 앱에는 회원가입과 로그인이 없습니다. 다만 광고를 보여 주기 위해 Google의 광고 서비스가 아래 정보를 처리합니다.</p>
      </header>
      <nav className="privacy-toc" aria-label="커서 서바이벌 개인정보처리방침 목차">
        <h2 className="h-small">목차</h2>
        <ol>{sections.map(([id, title]) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ol>
      </nav>
      <PolicySection index={0}>
        <p>게임 안에서 쓰는 이름, 진행 기록, 포인트, 장비, 소리와 진동 설정이 기기에 저장됩니다. 개발자에게 전송되지 않습니다. 앱을 삭제하거나 앱 데이터를 지우면 함께 삭제됩니다. 기기 백업을 켜면 이용자의 Google 계정 백업에 포함될 수 있습니다.</p>
      </PolicySection>
      <PolicySection index={1}>
        <p>앱은 Google Mobile Ads SDK로 광고를 보여 줍니다. Google은 광고 제공, 분석, 부정 이용 방지를 위해 다음 정보를 자동으로 수집하고 처리합니다.</p>
        <ul>
          <li>IP 주소(대략적인 위치 추정에 쓰일 수 있음)</li>
          <li>앱 실행, 탭, 동영상 조회 같은 앱 상호작용</li>
          <li>비정상 종료 기록, 실행 시간, 전력 사용 같은 진단 정보</li>
          <li>광고 ID, 앱 세트 ID 등 기기 식별자</li>
        </ul>
        <p>이 정보는 전송할 때 암호화됩니다. Google의 처리에는 <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google 개인정보처리방침</a>이 적용됩니다.</p>
      </PolicySection>
      <PolicySection index={2}>
        <p>Android 설정의 광고 메뉴에서 광고 ID를 재설정하거나 삭제할 수 있습니다. 법에 따라 동의가 필요한 지역에서는 앱이 먼저 동의를 묻고, 앱의 옵션 화면에서 선택을 바꿀 수 있습니다.</p>
      </PolicySection>
      <PolicySection index={3}>
        <p>2항의 광고 처리 외에는 어떤 정보도 제3자에게 제공하지 않습니다.</p>
      </PolicySection>
      <PolicySection index={4}>
        <p>광고를 위한 인터넷과 광고 ID 권한, 타격 피드백을 위한 진동 권한을 사용합니다. 진동은 옵션에서 끌 수 있습니다.</p>
      </PolicySection>
      <PolicySection index={5}>
        <p>앱은 13세 이상을 대상으로 하며, 아동의 개인정보를 의도적으로 수집하지 않습니다.</p>
      </PolicySection>
      <PolicySection index={6}>
        <p>바뀐 내용은 시행일과 함께 이 페이지에 게시합니다.</p>
      </PolicySection>
      <PolicySection index={7}>
        <dl className="privacy-contact">
          <div><dt>개인정보 보호책임자</dt><dd>유명훈</dd></div>
          <div><dt>이메일</dt><dd><a href="mailto:denghoon@yoobros.com">denghoon@yoobros.com</a></dd></div>
        </dl>
      </PolicySection>
    </article>
  );
}
