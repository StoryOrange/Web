/* Public browser configuration only. Never place service_role or secret keys here. */
window.ORANGESTORIES_CONFIG = Object.freeze({
  SUPABASE_URL: "https://sxgztvdgxjaimkxyratf.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_nAj68No8jkxeskr53KvmEA_PuSuArjx",
  /* Add an approved publisher ID and ad-unit IDs only after the account owner has configured them. */
  ADSENSE_CLIENT: "ca-pub-REPLACE_WITH_APPROVED_PUBLISHER_ID",
  ADSENSE_SLOTS: Object.freeze({
    home_top: "REPLACE_HOME_TOP_SLOT",
    home_inline: "REPLACE_HOME_INLINE_SLOT",
    home_bottom: "REPLACE_HOME_BOTTOM_SLOT",
    story_top: "REPLACE_STORY_TOP_SLOT",
    story_inline: "REPLACE_STORY_INLINE_SLOT",
    story_bottom: "REPLACE_STORY_BOTTOM_SLOT"
  }),
  /* Rewarded web inventory is Google Ad Manager / GPT, not a normal AdSense display slot. */
  GAM_NETWORK_CODE: "REPLACE_WITH_AD_MANAGER_NETWORK_CODE",
  GAM_REWARDED_AD_UNIT: "/REPLACE_NETWORK/ORANGESTORIES/REWARDED_CHAPTER"
});
