package cn.forestime.community.mobile;
// SPDX-License-Identifier: MPL-2.0

import java.io.IOException;
import java.io.InputStream;

/** 仅核对系统选择器刚写入的文档，逐块读取且不保留另一个副本。 */
final class ExportCheck {
    private ExportCheck(){}
    static boolean matches(InputStream in,byte[] bytes)throws IOException{
        if(in==null)throw new IOException();
        byte[] chunk=new byte[16384];
        int offset=0,n;
        while((n=in.read(chunk))!=-1){
            if(n==0)throw new IOException();
            if(n>bytes.length-offset)return false;
            for(int i=0;i<n;i++)if(bytes[offset++]!=chunk[i])return false;
        }
        return offset==bytes.length;
    }
}
