-- HorecaHub.az 016: tighten EXECUTE on SECURITY DEFINER functions.

revoke execute on function
  public.admin_update_profile(uuid, text, text, text, text, text, text, text[]),
  public.review_supplier_application(uuid, boolean, text),
  public.set_user_blocked(uuid, boolean),
  public.delete_user(),
  public.get_my_profile()
from public, anon;

grant execute on function
  public.admin_update_profile(uuid, text, text, text, text, text, text, text[]),
  public.review_supplier_application(uuid, boolean, text),
  public.set_user_blocked(uuid, boolean),
  public.delete_user(),
  public.get_my_profile()
to authenticated;

revoke execute on function
  public.enforce_support_flag(),
  public.handle_new_user(),
  public.hold_supplier_signup(),
  public.protect_profile_privileged_columns(),
  public.trigger_instagram_auto_post()
from public, anon, authenticated;
