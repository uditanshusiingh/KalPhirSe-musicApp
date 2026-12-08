-- Run in the Supabase SQL Editor if the Baraat Beats folder cannot be listed.
-- This permits listing only this folder; audio playback uses the public bucket URLs.
drop policy if exists "Public can list Baraat Beats tracks" on storage.objects;
create policy "Public can list Baraat Beats tracks"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'KalPhirSe'
    and (storage.foldername(name))[1] = 'baraat-beats'
  );
