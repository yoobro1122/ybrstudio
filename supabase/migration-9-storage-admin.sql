-- 관리자가 저장소 파일 목록·크기를 보고, 줄인 이미지로 바꾼 뒤 원본을 지울 수 있게 해요.
-- (Supabase에서 파일 목록 조회와 삭제에는 읽기 권한도 필요해요)
-- SQL Editor에서 이 파일만 한 번 실행하세요. 여러 번 실행해도 됩니다.
drop policy if exists "images admin select" on storage.objects;
create policy "images admin select" on storage.objects for select to authenticated
  using (bucket_id = 'images' and public.is_admin());
