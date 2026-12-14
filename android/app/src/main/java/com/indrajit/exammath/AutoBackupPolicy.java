package com.indrajit.exammath;

final class AutoBackupPolicy {
    static boolean canAttempt(boolean enabled,long queued,long done,boolean reconnect,boolean conflict) {
        return enabled&&queued>done&&!reconnect&&!conflict;
    }
    static boolean canSave(String remote,String baseline,boolean auto) {
        if(remote!=null)return remote.equals(baseline);
        return !auto||baseline==null;
    }
}
