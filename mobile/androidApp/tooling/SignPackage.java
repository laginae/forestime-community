// SPDX-License-Identifier: MPL-2.0
import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;

/** Use the Android build team's apksig API. Keep the local signing identity outside source and assets. */
public final class SignPackage {
    public static void main(String[] args)throws Exception{
        File output=new File(args[1]);
        if(args.length==2&&args[0].equals("--verify")){verify(output,null);return;}
        char[] password=System.getenv("FORESTIME_COMMUNITY_SIGN_PASSWORD").toCharArray();
        KeyStore ks=KeyStore.getInstance("PKCS12");
        try(InputStream in=new FileInputStream(args[2])){ks.load(in,password);}
        PrivateKey key=(PrivateKey)ks.getKey("forestime-community",password);
        Arrays.fill(password,'\0');
        X509Certificate cert=(X509Certificate)ks.getCertificate("forestime-community");
        ApkSigner.SignerConfig signer=new ApkSigner.SignerConfig.Builder("FOREST",key,Collections.singletonList(cert)).build();
        new ApkSigner.Builder(Collections.singletonList(signer))
            .setInputApk(new File(args[0])).setOutputApk(output).setMinSdkVersion(26)
            .setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true)
            .setV4SigningEnabled(false).build().sign();
        verify(output,cert);
    }
    private static void verify(File output,X509Certificate cert)throws Exception{
        ApkVerifier.Result result=new ApkVerifier.Builder(output).setMinCheckedPlatformVersion(26).build().verify();
        if(!result.isVerified()||!result.isVerifiedUsingV2Scheme()||!result.isVerifiedUsingV3Scheme()
           ||result.getSignerCertificates().size()!=1||(cert!=null&&!result.getSignerCertificates().get(0).equals(cert))){
            throw new GeneralSecurityException("APK verification failed: "+result.getErrors());
        }
        System.out.println("APK verified using Android apksig v2 + v3, API 26+");
        System.out.println("Signer SHA256 "+HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(result.getSignerCertificates().get(0).getEncoded())));
    }
}
