-- Guard site_settings against accidental blank/empty overwrites at the database layer.
-- Even if a misbehaving client, script, or cold-start serverless deployment sends default
-- empty JSON objects, PostgreSQL itself blocks the write before data can be lost.

CREATE OR REPLACE FUNCTION public.prevent_empty_site_settings_overwrite()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.key = 'profile' THEN
    IF COALESCE(btrim(OLD.value->>'fullName'), '') <> ''
       AND (
         COALESCE(btrim(NEW.value->>'fullName'), '') = ''
         OR COALESCE(btrim(NEW.value->>'heroStatement'), '') = ''
       ) THEN
      RAISE EXCEPTION 'Refusing to overwrite populated site_settings.profile with empty fullName/heroStatement';
    END IF;
  ELSIF NEW.key = 'routing' THEN
    IF (
         COALESCE(btrim(OLD.value->>'vcEmail'), '') <> ''
         OR COALESCE(btrim(OLD.value->>'paEmail'), '') <> ''
       )
       AND COALESCE(btrim(NEW.value->>'vcEmail'), '') = ''
       AND COALESCE(btrim(NEW.value->>'paEmail'), '') = '' THEN
      RAISE EXCEPTION 'Refusing to overwrite populated site_settings.routing with empty email addresses';
    END IF;
  ELSIF NEW.key = 'auth_meta' THEN
    IF COALESCE((OLD.value->>'adminBootstrapped')::boolean, false) = true
       AND COALESCE((NEW.value->>'adminBootstrapped')::boolean, false) = false THEN
      RAISE EXCEPTION 'Refusing to reset site_settings.auth_meta.adminBootstrapped from true to false';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_empty_site_settings_overwrite ON public.site_settings;

CREATE TRIGGER trg_prevent_empty_site_settings_overwrite
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_empty_site_settings_overwrite();
