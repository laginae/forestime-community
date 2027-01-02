// SPDX-License-Identifier: MPL-2.0
import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;

/** Use the Android build team's apksig API. Keep the local signing identity outside source and assets. */
public final class SignPackage {
    private static X509Certificate verified(File apk)throws Exception{
        ApkVerifier.Result result=new ApkVerifier.Builder(apk).setMinCheckedPlatformVersion(26).build().verify();
        if(!result.isVerified()||!result.isVerifiedUsingV2Scheme()||!result.isVerifiedUsingV3Scheme()
           ||result.getSignerCertificates().size()!=1)throw new GeneralSecurityException("APK signature verification failed");
        return result.getSignerCertificates().get(0);
    }
    public static void main(String[] args)throws Exception{
        File output=new File(args[1]);
        char[] password=System.getenv("FORESTIME_COMMUNITY_SIGN_PASSWORD").toCharArray();
        KeyStore ks=KeyStore.getInstance("PKCS12");
        try(InputStream in=new FileInputStream(args[2])){ks.load(in,password);}
        PrivateKey key=(PrivateKey)ks.getKey(args[3],password);
        Arrays.fill(password,'\0');
        X509Certificate cert=(X509Certificate)ks.getCertificate(args[3]);
        if(key==null||cert==null)throw new GeneralSecurityException("Missing private signing identity");
        cert.checkValidity();
        String digest=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(cert.getEncoded()));
        if(!"-".equals(args[4])&&!args[4].equals(digest))throw new GeneralSecurityException("Unexpected signer certificate");
        if(!"-".equals(args[5])&&!verified(new File(args[5])).equals(cert))throw new GeneralSecurityException("Prior APK signer mismatch");
        ApkSigner.SignerConfig signer=new ApkSigner.SignerConfig.Builder("FOREST",key,Collections.singletonList(cert)).build();
        new ApkSigner.Builder(Collections.singletonList(signer))
            .setInputApk(new File(args[0])).setOutputApk(output).setMinSdkVersion(26)
            .setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true)
            .setV4SigningEnabled(false).build().sign();
        if(!verified(output).equals(cert))throw new GeneralSecurityException("Output APK signer mismatch");
        System.out.println(digest);
    }
}
