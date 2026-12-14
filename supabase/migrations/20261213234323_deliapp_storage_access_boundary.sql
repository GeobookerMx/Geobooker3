-- All DeliApp object operations go through the authorized server.
-- Public catalog derivatives are served via Storage's public download endpoint.
-- Restrictive policies also constrain any present or future permissive policies.
create policy deliapp_server_managed_objects
on storage.objects as restrictive for all to anon, authenticated
using (bucket_id not in ('deliapp-verification','deliapp-media-drafts','deliapp-catalog'))
with check (bucket_id not in ('deliapp-verification','deliapp-media-drafts','deliapp-catalog'));
