/* =========================================================
   올인원 비서실 · 환경 설정
   ---------------------------------------------------------
   FIREBASE_DATABASE_URL 에 Firebase Realtime Database 주소를
   넣으면 실시간 연결 모드로 동작합니다.
   비워 두면 자동으로 "데모 모드"로 동작합니다.

   예)
   FIREBASE_DATABASE_URL: "https://pickle-office-default-rtdb.asia-southeast1.firebasedatabase.app"

   * 주소는 https://console.firebase.google.com 에서
     Realtime Database 를 만든 뒤 상단에 표시되는 URL 을 복사하면 됩니다.
     (끝에 / 를 붙여도 자동으로 정리됩니다.)
   * 주소를 코드에 직접 넣지 않고도, 화면 오른쪽 위 ⚙️ 설정에서
     입력하거나 주소 뒤에 ?db=주소 를 붙여 접속할 수 있습니다.
     (입력한 값은 그 브라우저에만 저장됩니다.)
   ========================================================= */

window.PICKLE_CONFIG = {
  /* 피클 합동 비서실 실시간 DB (Firebase Realtime Database · Spark 무료 플랜) */
  FIREBASE_DATABASE_URL: "https://pickle-office-f1429-default-rtdb.firebaseio.com",

  /* 회의실에서 내 이름으로 표시될 이름 */
  USER_NAME: "나영재",
};
