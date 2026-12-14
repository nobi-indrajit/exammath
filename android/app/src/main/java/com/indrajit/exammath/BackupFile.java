package com.indrajit.exammath;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;

final class BackupFile {
    static final int LIMIT=2*1024*1024;
    static final class TooLarge extends IOException {}
    static String read(InputStream in) throws IOException {
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        byte[] buffer=new byte[4096];int n;
        while((n=in.read(buffer))!=-1){
            if(out.size()+n>LIMIT)throw new TooLarge();
            out.write(buffer,0,n);
        }
        String s=StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(out.toByteArray())).toString();
        return s.startsWith("\uFEFF")?s.substring(1):s;
    }
}
